import test from 'node:test';
import assert from 'node:assert/strict';
import { register, login, recover } from '../src/models/vault.mjs';
function store() {
  const m = new Map();
  return {
    m,
    async read(id) {
      return m.get(id);
    },
    async compareWrite(o, v) {
      if ((m.get(o.id)?.rev ?? 0) !== v) throw Error('conflict');
      m.set(o.id, o);
    },
  };
}
test('offline account roundtrip, data separation, stale tab, backup, tampering', async () => {
  const s = store(),
    p = crypto.randomUUID(),
    s2 = store();
  const a = await register('实验甲', p, undefined, s);
  const other = await login('实验甲', p, s);
  const z = await register('实验乙', p, undefined, s);
  const edit = { ...a.profile, notes: { 1: 'only me 甲' } };
  await a.save(edit);
  await assert.rejects(other.save(other.profile), /conflict/);
  await assert.rejects(register('实验甲', p, undefined, s));
  await assert.rejects(login('实验甲', p + '?', s));
  const again = await login('实验甲', p, s);
  assert.deepEqual(again.profile.notes, edit.notes);
  assert.deepEqual(z.profile.notes, {});
  const backup = await again.backup(again.profile);
  assert.ok(!['实验甲', p, 'only me'].some((x) => backup.includes(x)));
  assert.deepEqual((await recover(backup, p, s2)).profile.notes, edit.notes);
  await assert.rejects(recover(backup, p, s));
  await assert.rejects(recover(backup, p + '?', store()));
  await assert.rejects(recover(backup.replace('"rev":2', '"rev":3'), p, store()));
  await assert.rejects(z.verifyBackup(backup, p));
  await assert.rejects(register('<wrong>', p, undefined, s));
  const empty = await register('hello', p, undefined, s2);
  assert.equal((await login('HELLO', p, s2)).profile.name, empty.profile.name);
  await assert.rejects(register('Hello', p, undefined, s2));
});
