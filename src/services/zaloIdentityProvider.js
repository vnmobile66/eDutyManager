'use strict';
const AppError = require('../utils/AppError');

function createZaloIdentityProvider({ config, fetchImpl = global.fetch }) {
    return {
        async verifyAccessToken(accessToken) {
            const token = typeof accessToken === 'string' ? accessToken.trim() : '';
            if (!token) {
                throw new AppError('Invalid Zalo access token', 401, 'ZALO_TOKEN_INVALID');
            }

            const c = new AbortController();
            const timer = setTimeout(() => c.abort(), config.zaloIdentityTimeoutMs);

            try {
                const url = new URL(config.zaloUserInfoUrl);
                if (!url.searchParams.has('fields')) {
                    url.searchParams.set('fields', 'id,name,picture');
                }

                const r = await fetchImpl(url, {
                    method: 'GET',
                    signal: c.signal,
                    headers: {
                        Accept: 'application/json',
                        access_token: token,
                    },
                });

                if (r.status === 401 || r.status === 403) {
                    throw new AppError('Invalid Zalo access token', 401, 'ZALO_TOKEN_INVALID');
                }
                if (!r.ok) {
                    throw new AppError('Zalo identity service is unavailable', 503, 'ZALO_SERVICE_UNAVAILABLE');
                }

                const b = await r.json();
                if (b && b.error && Number(b.error) !== 0) {
                    console.warn('ZALO_VERIFY_ERROR', {
                        error: b.error,
                        message: b.message,
                        tokenLen: token.length,
                    });
                    throw new AppError('Invalid Zalo access token', 401, 'ZALO_TOKEN_INVALID');
                }

                const x = b.data || b;
                if (!x || !x.id) {
                    throw new AppError('Invalid Zalo access token', 401, 'ZALO_TOKEN_INVALID');
                }

                return {
                    zaloUserId: String(x.id),
                    displayName: x.name,
                    avatarUrl: x.avatar || x.picture?.data?.url,
                };
            } catch (e) {
                if (e.isOperational) throw e;
                throw new AppError('Zalo identity service is unavailable', 503, 'ZALO_SERVICE_UNAVAILABLE');
            } finally {
                clearTimeout(timer);
            }
        },
    };
}

module.exports = { createZaloIdentityProvider };