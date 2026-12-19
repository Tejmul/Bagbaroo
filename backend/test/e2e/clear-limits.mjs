// Between browser tests: forgets how many requests each address and account made, because all tests share one admin.
// Only touches the throwaway Redis database of the browser tests. Sign-in limits and lockouts stay.
import { Redis } from 'ioredis';

const redis = new Redis(process.env.E2E_REDIS_URL ?? 'redis://localhost:6380/2');
const keys = [...(await redis.keys('rl:ip:*')), ...(await redis.keys('rl:profile:*'))];
if (keys.length) await redis.del(...keys);
await redis.quit();
