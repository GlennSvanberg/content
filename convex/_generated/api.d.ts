/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as artifactVersions from "../artifactVersions.js";
import type * as artifacts from "../artifacts.js";
import type * as builds from "../builds.js";
import type * as comments from "../comments.js";
import type * as contextBriefs from "../contextBriefs.js";
import type * as contexts from "../contexts.js";
import type * as http from "../http.js";
import type * as lib_identity from "../lib/identity.js";
import type * as messages from "../messages.js";
import type * as migrations from "../migrations.js";
import type * as threads from "../threads.js";
import type * as variants from "../variants.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  artifactVersions: typeof artifactVersions;
  artifacts: typeof artifacts;
  builds: typeof builds;
  comments: typeof comments;
  contextBriefs: typeof contextBriefs;
  contexts: typeof contexts;
  http: typeof http;
  "lib/identity": typeof lib_identity;
  messages: typeof messages;
  migrations: typeof migrations;
  threads: typeof threads;
  variants: typeof variants;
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
