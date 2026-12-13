// All profiles are local. Only an opaque account index and encrypted blobs persist.
const utf8 = new TextEncoder();
const decode = new TextDecoder();
const fmt = 'silicon-lab.v1';
const random = (n) => crypto.getRandomValues(new Uint8Array(n));
const to64 = (bytes) => {
  let s = '';
  for (let i = 0; i < bytes.length; i += 16384) s += String.fromCharCode(...bytes.subarray(i, i + 16384));
  return btoa(s);
};
const from64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
export const initialState = (name = '临时访客') => ({
  name,
  created: Date.now(),
  version: 1,
  path: 'all',
  theme: 'light',
  last: '',
  read: {},
  labs: {},
  drafts: {},
  passed: {},
  answers: {},
  attempts: [],
  notes: {},
  stars: {},
  exams: {},
  cases: {},
  activity: {},
  project: {},
  diagnostic: null,
  gateDraft: null,
  playground: null,
  flags: {},
  routeTimes: {},
});
export const normalizeName = (name) => name.normalize('NFKC').trim();
async function accountId(name) {
  if (!globalThis.crypto?.subtle) throw Error('当前浏览器缺少本地加密支持。请使用新版 Chrome 或 Edge。');
  if (!/^[\p{L}\p{N}_-]{2,24}$/u.test(name))
    throw Error('用户名需为 2 至 24 个汉字、字母、数字、短横线或下划线。');
  return to64(
    new Uint8Array(await crypto.subtle.digest('SHA-256', utf8.encode(fmt + '|' + name.toLowerCase()))),
  );
}
async function derive(pass, salt) {
  const key = await crypto.subtle.importKey('raw', utf8.encode(pass), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: from64(salt), iterations: 600000, hash: 'SHA-256' },
    key,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}
const aad = (id, version) => utf8.encode([fmt, id, version].join(':'));
async function seal({ id, key, salt }, profile, rev) {
  const iv = random(12);
  const data = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: aad(id, rev) },
    key,
    utf8.encode(JSON.stringify(profile)),
  );
  return { format: fmt, id, salt, rev, iv: to64(iv), data: to64(new Uint8Array(data)) };
}
async function unlock(obj, key) {
  try {
    const clear = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: from64(obj.iv), additionalData: aad(obj.id, obj.rev) },
      key,
      from64(obj.data),
    );
    const profile = JSON.parse(decode.decode(clear));
    if (
      profile.version !== 1 ||
      (await accountId(profile.name)) !== obj.id ||
      !Array.isArray(profile.attempts)
    )
      throw Error();
    return { ...initialState(profile.name), ...profile };
  } catch {
    throw Error('用户名或密码不正确，或加密文件已损坏。');
  }
}
let db;
function openDb() {
  if (db) return db;
  db = new Promise((resolve, reject) => {
    const req = indexedDB.open('silicon-lab-7', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('accounts', { keyPath: 'id' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(Error('浏览器未允许本地存储。请切换到普通窗口，或尝试临时体验。'));
  });
  return db;
}
export const browserStore = {
  async read(id) {
    const d = await openDb();
    return new Promise((resolve, reject) => {
      const r = d.transaction('accounts').objectStore('accounts').get(id);
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
  },
  // Read and write share one IDB transaction. No race between revision check and put.
  async compareWrite(rec, oldRev) {
    const d = await openDb();
    return new Promise((resolve, reject) => {
      const t = d.transaction('accounts', 'readwrite'),
        store = t.objectStore('accounts'),
        get = store.get(rec.id);
      let problem;
      get.onsuccess = () => {
        if ((get.result?.rev ?? 0) !== oldRev) {
          problem = Error(
            oldRev
              ? '另一个窗口已保存更新。本页暂停写入，请先导出备份，再重新登录。'
              : '本机已有同名账号，请登录或换一个用户名。',
          );
          problem.conflict = !!oldRev;
          t.abort();
          return;
        }
        store.put(rec);
      };
      t.oncomplete = () => resolve();
      t.onabort = () => reject(problem || Error('本机保存失败。请先导出加密备份，检查浏览器可用空间。'));
    });
  },
};
function openSession(obj, key, profile, store) {
  const details = { id: obj.id, salt: obj.salt, key };
  let revision = obj.rev,
    queue = Promise.resolve();
  return {
    profile,
    save(next) {
      const saving = queue.then(async () => {
        const rec = await seal(details, next, revision + 1);
        await store.compareWrite(rec, revision);
        revision = rec.rev;
      });
      queue = saving.catch(() => {});
      return saving;
    },
    async backup(next) {
      await queue;
      return JSON.stringify(await seal(details, next, revision));
    },
    async verifyBackup(json, pass) {
      const bak = parseFile(json);
      if (bak.id !== obj.id) throw Error('备份属于其他账号。请退出后通过「恢复备份」打开。');
      return unlock(bak, pass ? await derive(pass, bak.salt) : key);
    },
  };
}
export async function register(username, password, seed, store = browserStore) {
  const name = normalizeName(username),
    id = await accountId(name);
  if (password.trim().length < 10 || password.length > 256)
    throw Error('请设置 10 至 256 位密码，建议使用独立的长口令。');
  if (await store.read(id)) throw Error('本机已有同名账号，请登录或换一个用户名。');
  const salt = to64(random(16)),
    key = await derive(password, salt);
  const profile = { ...initialState(name), ...seed, name };
  const obj = await seal({ key, id, salt }, profile, 1);
  await store.compareWrite(obj, 0);
  return openSession(obj, key, profile, store);
}
export async function login(username, pass, store = browserStore) {
  const id = await accountId(normalizeName(username)),
    obj = await store.read(id);
  if (!obj) throw Error('当前浏览器没有这个账号。请检查用户名，或从加密备份恢复。');
  const key = await derive(pass, obj.salt);
  return openSession(obj, key, await unlock(obj, key), store);
}
function parseFile(json) {
  try {
    const obj = JSON.parse(json);
    if (
      obj.format !== fmt ||
      !Number.isSafeInteger(obj.rev) ||
      obj.rev <= 0 ||
      from64(obj.iv).length !== 12 ||
      from64(obj.salt).length !== 16 ||
      typeof obj.data !== 'string' ||
      from64(obj.id).length !== 32
    )
      throw Error();
    return obj;
  } catch {
    throw Error('请使用硅阶实验室导出的 .silicon 加密备份。');
  }
}
export async function recover(json, pass, store = browserStore) {
  const obj = parseFile(json);
  const key = await derive(pass, obj.salt),
    profile = await unlock(obj, key);
  if (await store.read(obj.id))
    throw Error('本机已有同名账号。为避免覆盖，请先登录，再到「学习记录」恢复备份。');
  await store.compareWrite(obj, 0);
  return openSession(obj, key, profile, store);
}
