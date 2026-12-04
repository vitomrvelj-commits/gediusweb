import { episodes } from "../../src/lib.js";
export const onRequestGet = ({ env, waitUntil }) => episodes(env, { waitUntil });
