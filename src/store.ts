import { atom } from "jotai";
import { QaItem, ThemeMode } from "./types/types";
import { atomWithStorage } from "jotai/utils";

export const questionAtom = atom("");
export const answerAtom = atom("");
export const historyAtom = atom<QaItem[]>([]);
export const statusAtom = atom("初期化中...");

export const themeAtom = atomWithStorage<ThemeMode>("theme", "dark");
