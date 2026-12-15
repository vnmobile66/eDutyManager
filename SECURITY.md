# Development authentication bypass

`DEV_AUTH_BYPASS` is only for a local `NODE_ENV=development` process. It is rejected on every Vercel environment and all non-development environments. It permits anyone holding the temporary bypass key to impersonate any already-whitelisted Zalo ID; never use it with production data, release it in a client build, or enable it through a tunnel exposed broadly. Disable it and rotate/remove the key after testing.

Postman local example: send `POST /api/v1/auth/zalo`, header `X-Dev-Auth-Key: <temporary 32+ character key>`, and body `{ "devZaloUserId": "an-already-whitelisted-id" }`. Repeat for each of the ten whitelisted IDs by changing only `devZaloUserId`.
