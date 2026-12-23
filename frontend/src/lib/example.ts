import type { EvaluateResponse } from "./types";
import saved from "./example.json";

/** A real result, shown when someone has used up the free tries. */
export const example = saved as EvaluateResponse & { topic: string; savedOn: string };
