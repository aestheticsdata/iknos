import type { SchemaObject } from "@nestjs/swagger";

export type { SchemaObject };

/** A response example typed with its contract, and the keys of it that may be `null`. */
export type ExampleSchema<T> = { example: T; nullable: (keyof T)[] };
