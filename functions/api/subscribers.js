import { exportSubscribers } from "../../src/lib.js";
export const onRequestGet = ({ request, env }) => exportSubscribers(request, env);
