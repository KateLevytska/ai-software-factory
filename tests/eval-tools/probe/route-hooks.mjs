// Node customization hook: wraps the 'fastify' module so every registered route is appended to $ROUTES_OUT.
import { register } from 'node:module';
register('./route-loader.mjs', import.meta.url);
