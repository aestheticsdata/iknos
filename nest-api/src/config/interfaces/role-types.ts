import type { ROLE } from "../role";

export type Role = (typeof ROLE)[keyof typeof ROLE];
