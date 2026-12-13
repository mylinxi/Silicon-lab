import { useState } from 'react';
import { LockKeyhole, Eye, EyeOff, User, HardDrive, ShieldCheck, Play, FileCheck2 } from 'lucide-react';
import { Brand, Chip } from '../components/Chip.jsx';
import { Button, IB, FileButton, Notice, Field, Modal, Filter } from '../components/common.jsx';
import { register, login, recover, initialState } from '../models/vault.mjs';

export function Auth({ onEnter, seed, close, initial = 'register', idle = false, onTrial }) {
  const [mode, setMode] = useState(initial),
    [name, setName] = useState(''),
    [pass, setPass] = useState(''),
    [err, setErr] = useState(''),
    [visible, show] = useState(false),
    [busy, setBusy] = useState(false),
    [file, setFile] = useState(null),
    [help, setHelp] = useState(false);
  function select(m) {
    if (busy) return;
    setMode(m);
    setPass('');
    show(false);
    setErr('');
    setFile(null);
  }
  const create = mode === 'register',
    restore = mode === 'recover';
  const title = restore ? '恢复本机账号' : create ? '创建本机账号' : '登录实验室';
  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setErr('');
    try {
      if (restore && !file) throw Error('请先选择导出的 .silicon 文件。');
      const session = await (restore
        ? recover(file.data, pass)
        : create
          ? register(name, pass, seed)
          : login(name, pass));
      onEnter(session);
    } catch (e) {
      setErr(e.message || '无法访问本地存储。请使用普通浏览器窗口。');
    } finally {
      setBusy(false);
    }
  };
  const form = (
    <div className="auth-form">
      {!seed && (
        <div className="row auth-flag">
          <HardDrive size={16} />
          {document.getElementById('engine') ? '单文件离线版' : '本机加密账号'}
        </div>
      )}
      {!seed && !restore && (
        <Filter
          aria="选择账号操作"
          items={[
            ['register', '注册'],
            ['login', '登录'],
          ]}
          value={mode}
          onChange={select}
        />
      )}
      {!seed && <h2>{title}</h2>}
      <p className="sub">
        {restore
          ? '用原密码解密备份，在当前浏览器恢复账号。'
          : seed
            ? '本次体验的笔记、代码和学习进度会存入新账号。'
            : create
              ? '进度、笔记和代码加密保存在当前浏览器。'
              : '输入在这个浏览器中注册的用户名和密码。'}
      </p>
      <form className="stack" onSubmit={submit}>
        {idle && mode === 'login' && <Notice kind="ok">长时间未操作，已退出账号。请重新登录。</Notice>}
        {!restore ? (
          <Field label="用户名">
            <div className="input-group">
              <User size={18} />
              <input
                aria-label="用户名"
                value={name}
                maxLength={24}
                required
                onChange={(e) => setName(e.target.value)}
                placeholder="中文、字母或数字"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck="false"
              />
            </div>
          </Field>
        ) : (
          <div className="stack-tight">
            <FileButton
              label={file ? '更换备份文件' : '选择 .silicon 备份文件'}
              accept=".silicon,.json"
              onFile={(data, name) => {
                setFile({ name, data });
                setErr('');
              }}
              onError={setErr}
            />
            {file && (
              <small className="row">
                <FileCheck2 size={16} />
                {file.name}
              </small>
            )}
          </div>
        )}
        <Field label={restore ? '备份密码' : '密码'}>
          <div className="input-group">
            <LockKeyhole size={18} />
            <input
              aria-label={restore ? '备份密码' : '密码'}
              maxLength={256}
              value={pass}
              type={visible ? 'text' : 'password'}
              onChange={(e) => setPass(e.target.value)}
              placeholder={create ? '至少 10 位，请使用独立密码' : '输入密码'}
              required
              autoComplete={create ? 'new-password' : 'current-password'}
            />
            <IB
              icon={visible ? EyeOff : Eye}
              label={visible ? '隐藏密码' : '显示密码'}
              size={17}
              onClick={() => show(!visible)}
            />
          </div>
        </Field>
        {err && <Notice kind="error">{err}</Notice>}
        {create && <small className="faint">请牢记密码。本地账号无法通过邮箱找回。</small>}
        <Button type="submit" className="auth-submit" disabled={busy}>
          {busy ? '正在处理…' : create ? '注册并开始学习' : restore ? '解密并恢复' : '登录'}
        </Button>
      </form>
      {!seed && (
        <>
          <div className="auth-links">
            <button className="text-btn" onClick={() => select(restore ? 'login' : 'recover')}>
              {restore ? '返回登录' : '恢复备份'}
            </button>
            <button className="text-btn" onClick={() => setHelp(true)}>
              数据存在哪里？
            </button>
          </div>
          {!restore && (
            <div className="guest-link">
              <Button
                variant="outline"
                icon={Play}
                onClick={() => onEnter({ guest: true, profile: initialState() })}
              >
                临时体验
              </Button>
              {onTrial && (
                <button type="button" className="text-btn" onClick={onTrial}>
                  试试三步小实验
                </button>
              )}
              <small>退出后不保留记录</small>
            </div>
          )}
        </>
      )}
    </div>
  );
  if (seed)
    return (
      <Modal title={title} onClose={close}>
        {form}
      </Modal>
    );
  return (
    <main className="auth">
      <section className="auth-illustration">
        <Brand />
        <div className="auth-center">
          <div className="auth-copy">
            <div className="kicker">
              <i />
              数字 IC 交互实验平台
            </div>
            <h1>
              从逻辑门到<span>时序收敛</span>
            </h1>
            <p>搭建电路，编写 RTL，在波形里验证你的设计。</p>
          </div>
          <Chip />
        </div>
        <div className="auth-stats">
          {[
            [10, '学习章节'],
            [30, '交互实验'],
            [24, 'RTL 编程题'],
          ].map(([n, t]) => (
            <div key={t}>
              <b>{n}</b>
              {t}
            </div>
          ))}
        </div>
      </section>
      <section className="auth-side">{form}</section>
      {help && (
        <Modal title="账号和数据" onClose={() => setHelp(false)}>
          <div className="stack copy">
            <p>
              这是独立的本机账号，无需
              ChatGPT、邮箱或手机。在线版只加载静态资源。代码和账号留在当前浏览器，仿真在本机运行。临时体验只使用内存，刷新或关闭页面后内容会消失。
            </p>
            <p>
              注册后，密码在本机生成加密密钥。账号保存在当前浏览器的
              IndexedDB，浏览器只存加密记录和必要的索引。重新打开网页需要再次登录。默认 30
              分钟无操作后，已保存的账号会自动退出。可在「学习记录」调整时间。
            </p>
            <p>
              在「学习记录」可导出加密备份。换电脑、移动网页、清理浏览器或改用其他浏览器前请先备份。忘记密码后无法解密。共用电脑时请退出账号，并避免让共享浏览器记住密码。
            </p>
            <Button onClick={() => setHelp(false)} icon={ShieldCheck}>
              我知道了
            </Button>
          </div>
        </Modal>
      )}
    </main>
  );
}
