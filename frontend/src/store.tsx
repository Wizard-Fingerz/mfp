import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { api } from "./lib/api.ts";
import type { PlannerData } from "./lib/data.ts";
import { normalize, pay } from "./lib/normalize.ts";
import { createEngine, type Engine } from "./lib/engine.ts";
import { n, sum, type Row } from "./lib/finance.ts";

const CACHE_KEY = "mfp-state-v2";
const LEGACY_KEY = "mfp-web-v1";

export interface UiState {
  tab: number;
  month: string;
  year: boolean;
  acc: number;
}

export interface Toast {
  text: string;
  kind: "ok" | "err";
}

export type SaveState = "idle" | "saving" | "saved" | "error";

interface Store {
  d: PlannerData;
  loaded: boolean;
  authenticated: boolean;
  ui: UiState;
  setUi: (patch: Partial<UiState>) => void;
  engine: Engine;
  commit: (fn: (d: PlannerData) => void, msg?: string) => void;
  say: (text: string) => void;
  toast: Toast | null;
  saveState: SaveState;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  saveRow: (collection: string, values: Record<string, string>, editingId?: string) => string | null;
  deleteRow: (collection: string, id: string) => void;
  setSetting: (key: string, raw: string, numeric: boolean) => void;
  setAccText: (key: string, v: string) => void;
  setAccNum: (key: string, v: string) => void;
  saveSim: (name: string, month: string, left: number) => void;
  loadSim: (id: string) => void;
  deleteSim: (id: string) => void;
}

const Ctx = createContext<Store | null>(null);

export function usePlanner(): Store {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("usePlanner outside provider");
  return ctx;
}

export function PlannerProvider({ children }: { children: ReactNode }) {
  const [d, setDState] = useState<PlannerData | null>(null);
  const [ui, setUiState] = useState<UiState>({ tab: 0, month: "", year: false, acc: 0 });
  const [toast, setToast] = useState<Toast | null>(null);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [authenticated, setAuthenticated] = useState(() => {
    // Check for existing auth in localStorage
    try {
      return localStorage.getItem("mfp-auth") === "true";
    } catch {
      return false;
    }
  });
  const dRef = useRef<PlannerData | null>(null);
  const uiRef = useRef(ui);
  uiRef.current = ui;
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const say = useCallback((text: string) => {
    setToast({
      text,
      kind: /^(Saved|Copied|Loaded|Deleted)/.test(text) ? "ok" : "err",
    });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 5000);
  }, []);

  const persist = useCallback((data: PlannerData) => {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(data));
    } catch {
      /* storage full/blocked — server copy still works */
    }
    if (saveTimer.current) clearTimeout(saveTimer.current);
    setSaveState("saving");
    saveTimer.current = setTimeout(() => {
      api
        .putState(data)
        .then(() => {
          setSaveState("saved");
          setTimeout(() => setSaveState("idle"), 2500);
        })
        .catch(() => {
          setSaveState("error");
          say("Could not reach the server — changes kept in this browser only");
        });
    }, 800);
  }, [say]);

  const setD = useCallback(
    (next: PlannerData) => {
      dRef.current = next;
      setDState(next);
      persist(next);
    },
    [persist]
  );

  const commit = useCallback(
    (fn: (d: PlannerData) => void, msg?: string) => {
      const cur = dRef.current;
      if (!cur) return;
      const next = structuredClone(cur);
      fn(next);
      setD(next);
      if (msg) say(msg);
    },
    [setD, say]
  );

  // initial load: server -> legacy localStorage -> fresh seed
  useEffect(() => {
    let cancelled = false;
    (async () => {
      let data: PlannerData | null = null;
      try {
        const res = await api.getState();
        if (res.exists && res.data) {
          data = normalize(res.data);
          // heal the server copy if normalization changed anything
          api.putState(data).catch(() => {});
        }
      } catch {
        /* offline / backend down — fall through to local copies */
      }
      if (!data) {
        try {
          const cached = localStorage.getItem(CACHE_KEY);
          const legacy = localStorage.getItem(LEGACY_KEY);
          const raw = cached ?? legacy;
          data = normalize(raw ? JSON.parse(raw) : null);
        } catch {
          data = normalize(null);
        }
        api.putState(data).catch(() => {});
      }
      if (cancelled) return;
      dRef.current = data;
      setDState(data);
      setUiState((u) => ({ ...u, month: data!.settings.start || new Date().toISOString().slice(0, 7) }));
      persist(data);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // flush pending save when the tab closes
  useEffect(() => {
    const flush = () => {
      const cur = dRef.current;
      if (cur)
        fetch("/api/state", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ data: cur }),
          keepalive: true,
        }).catch(() => {});
    };
    window.addEventListener("beforeunload", flush);
    return () => window.removeEventListener("beforeunload", flush);
  }, []);

  const setUi = useCallback((patch: Partial<UiState>) => {
    setUiState((u) => ({ ...u, ...patch }));
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    await api.login(email, password);
    setAuthenticated(true);
    try {
      localStorage.setItem("mfp-auth", "true");
      localStorage.setItem("mfp-user", JSON.stringify({ email }));
    } catch {}
  }, []);

  const logout = useCallback(() => {
    setAuthenticated(false);
    try {
      localStorage.removeItem("mfp-auth");
    } catch {}
  }, []);

  const saveRow = useCallback(
    (collection: string, values: Record<string, string>, editingId?: string): string | null => {
      const cur = dRef.current;
      if (!cur) return "Still loading…";
      const row: Row = { ...values, id: editingId || "r" + Date.now() };
      if (collection === "coop" || collection === "payments") row.acc = uiRef.current.acc;
      if (collection === "plan" && row.freq !== "Once" && !(row.to >= row.from))
        return "Give repeating items an end date.";
      if (collection === "budget") {
        const used = sum(
          cur.budget.filter((x) => x.date === row.date && x.id !== row.id),
          "amount"
        );
        if (!/-(15|28)$/.test(row.date)) return "Use the 15th or 28th.";
        if (!cur.settings.salary) return "Enter your salary in Simulator first.";
        if (used + n(row.amount) > pay(cur.settings, Number(row.date.slice(-2))))
          return "This exceeds the salary instalment.";
      }
      if (row.date && !["personal", "goals"].includes(collection))
        setUiState((u) => ({ ...u, month: String(row.date).slice(0, 7) }));
      if (collection === "expenses" && String(row.category).startsWith("Cooperative deposit")) {
        commit((d) => {
          d.payments = [
            ...d.payments,
            {
              id: row.id,
              date: row.date,
              amount: row.amount,
              note: row.note,
              acc: Number(String(row.category).slice(-1)) - 1,
            },
          ];
          d.expenses = d.expenses.filter((x) => x.id !== row.id);
        });
        say("Saved");
        return null;
      }
      commit((d) => {
        const list = (d as any)[collection] as Row[];
        (d as any)[collection] = editingId
          ? list.map((x) => (x.id === row.id ? row : x))
          : [...list, row];
      });
      say("Saved");
      return null;
    },
    [commit, say]
  );

  const deleteRow = useCallback(
    (collection: string, id: string) => {
      commit((d) => {
        (d as any)[collection] = ((d as any)[collection] as Row[]).filter((x) => x.id !== id);
      });
    },
    [commit]
  );

  const setSetting = useCallback(
    (key: string, raw: string, numeric: boolean) => {
      if (raw === "") return;
      commit((d) => {
        d.settings[key] = numeric ? Math.max(0, n(raw)) : raw;
      });
    },
    [commit]
  );

  const setAccText = useCallback(
    (key: string, v: string) => {
      commit((d) => {
        const a = d.accounts![uiRef.current.acc];
        if (a) a[key] = v.trim();
      });
    },
    [commit]
  );

  const setAccNum = useCallback(
    (key: string, v: string) => {
      commit((d) => {
        const a = d.accounts![uiRef.current.acc];
        if (a) a[key] = Math.max(0, n(v));
      });
    },
    [commit]
  );

  const saveSim = useCallback(
    (name: string, month: string, left: number) => {
      commit((d) => {
        d.sims = [
          ...(d.sims ?? []),
          {
            id: "m" + Date.now(),
            name: name.trim() || "Simulation " + ((d.sims ?? []).length + 1),
            month,
            left,
            data: structuredClone({ settings: d.settings, accounts: d.accounts, living: d.living }),
          },
        ];
      }, "Saved");
    },
    [commit]
  );

  const loadSim = useCallback(
    (id: string) => {
      const cur = dRef.current;
      const m = (cur?.sims ?? []).find((x: any) => x.id === id);
      if (!cur || !m) return;
      commit((d) => {
        const keep = d.accounts;
        Object.assign(d, structuredClone(m.data));
        d.accounts = (d.accounts ?? []).map((a: any, i: number) => ({
          ...a,
          bank: keep?.[i]?.bank,
          acname: keep?.[i]?.acname,
          acno: keep?.[i]?.acno,
        }));
      });
      setUiState((u) => ({ ...u, month: m.month }));
      say("Loaded");
    },
    [commit, say]
  );

  const deleteSim = useCallback(
    (id: string) => {
      commit((d) => {
        d.sims = (d.sims ?? []).filter((x: any) => x.id !== id);
      }, "Deleted");
    },
    [commit]
  );

  const engine = useMemo(
    () => (d ? createEngine(d, { month: ui.month, year: ui.year, acc: ui.acc }) : null),
    [d, ui.month, ui.year, ui.acc]
  );

  const value: Store = {
    d: d!,
    loaded: d != null,
    ui,
    setUi,
    engine: engine!,
    commit,
    say,
    toast,
    saveState,
    authenticated,
    login,
    logout,
    saveRow,
    deleteRow,
    setSetting,
    setAccText,
    setAccNum,
    saveSim,
    loadSim,
    deleteSim,
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
