/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as crons from "../crons.js";
import type * as go from "../go.js";
import type * as goClocks from "../goClocks.js";
import type * as goLogic from "../goLogic.js";
import type * as rooms from "../rooms.js";
import type * as tangdou from "../tangdou.js";
import type * as tangdouLogic from "../tangdouLogic.js";
import type * as uno from "../uno.js";
import type * as unoLogic from "../unoLogic.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  crons: typeof crons;
  go: typeof go;
  goClocks: typeof goClocks;
  goLogic: typeof goLogic;
  rooms: typeof rooms;
  tangdou: typeof tangdou;
  tangdouLogic: typeof tangdouLogic;
  uno: typeof uno;
  unoLogic: typeof unoLogic;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
