import { installer } from '../install/serve.mjs';

export const onRequest = installer('install.ps1');
