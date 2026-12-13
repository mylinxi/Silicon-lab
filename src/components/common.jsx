import { createContext, useContext, useEffect, useRef, useState } from 'react';
import {
  X,
  Check,
  Search,
  NotebookPen,
  Bookmark,
  FileUp,
  Lightbulb,
  AlertCircle,
  Info,
  CheckCircle2,
} from 'lucide-react';
export const LabContext = createContext(null);
export const useLab = () => useContext(LabContext);
export const pad = (n) => ('' + n).padStart(2, '0');
export const sign = (n) => (n > 0 ? '+' + n : String(n));
export const percent = (n, total) => (total ? Math.round((n * 100) / total) : 0);
export const today = (date = new Date()) =>
  [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join('-');
export function go(href) {
  if (location.hash === '#' + href) window.scrollTo(0, 0);
  else location.hash = href;
}
export function download(filename, text, type = 'text/plain;charset=utf-8') {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
export function Button({ icon: Icon, variant = 'primary', children, className = '', to, ...props }) {
  const Comp = to ? 'a' : 'button';
  return (
    <Comp
      {...(to ? { href: '#' + to } : { type: 'button' })}
      className={'btn ' + variant + ' ' + className}
      {...props}
    >
      {Icon && <Icon size={17} aria-hidden />}
      {children}
    </Comp>
  );
}
export function IB({ icon: Icon, label, className = '', size = 19, ...props }) {
  return (
    <button type="button" title={label} aria-label={label} className={'ib ' + className} {...props}>
      <Icon size={size} aria-hidden />
    </button>
  );
}
export function Notice({ kind = 'neutral', children, className = '' }) {
  const Icon =
    kind === 'ok' ? CheckCircle2 : kind === 'error' ? AlertCircle : kind === 'hint' ? Lightbulb : Info;
  return (
    <div role={kind === 'error' ? 'alert' : 'status'} className={'notice ' + kind + ' ' + className}>
      <Icon size={18} />
      <div>{children}</div>
    </div>
  );
}
export function Heading({ eyebrow, title, desc, children }) {
  return (
    <header className="heading">
      <div>
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1>{title}</h1>
        {desc && <p>{desc}</p>}
      </div>
      {children && <div className="row">{children}</div>}
    </header>
  );
}
export function Meter({ v = 0, max = 100, label = '进度' }) {
  return (
    <div
      className="meter"
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={v}
    >
      <div style={{ width: percent(v, max) + '%' }} />
    </div>
  );
}
export function Field({ label, note, children }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {note && <small>{note}</small>}
    </label>
  );
}
export function Modal({ title, onClose, children, wide = false }) {
  const ref = useRef();
  useEffect(() => {
    const dl = ref.current;
    dl.showModal();
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      dl.close();
      document.body.style.overflow = prev;
    };
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      aria-label={title}
      className={wide ? 'wide' : ''}
    >
      <div className="modal-inner">
        <div className="between modal-head">
          <h2>{title}</h2>
          <IB icon={X} label="关闭" onClick={onClose} />
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function Filter({ items, value, onChange, aria = '筛选' }) {
  return (
    <div className="filter" role="group" aria-label={aria}>
      {items.map(([v, label]) => (
        <button key={v} aria-pressed={value === v} onClick={() => onChange(v)}>
          {label}
        </button>
      ))}
    </div>
  );
}
export function SearchBox({ value, onChange, placeholder = '搜索', autoFocus = false }) {
  return (
    <div className="searchbox">
      <Search size={17} />
      <input
        aria-label={placeholder}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoFocus={autoFocus}
      />
      {value && <IB icon={X} label="清除搜索" onClick={() => onChange('')} />}
    </div>
  );
}
export function Empty({ children }) {
  return <div className="empty">{children}</div>;
}
export function Note({ id, title, summary }) {
  const { profile, put, toast } = useLab();
  const [open, setOpen] = useState(false);
  let v = profile.notes[id]?.text || '';
  const save = (text) => put('notes', id, { title, text, at: Date.now() });
  return (
    <>
      <IB
        label={profile.stars[id] ? '取消收藏' : '收藏'}
        icon={Bookmark}
        className={profile.stars[id] ? 'marked' : ''}
        onClick={() => {
          put('stars', id, profile.stars[id] ? false : title);
          toast(profile.stars[id] ? '已取消收藏' : '已加入学习记录');
        }}
      />
      <Button variant="outline" icon={NotebookPen} onClick={() => setOpen(true)}>
        {v ? '查看笔记' : '记笔记'}
      </Button>
      {open && (
        <Modal title="实验笔记" onClose={() => setOpen(false)}>
          <p className="muted">{title}</p>
          <textarea
            className="note"
            aria-label="笔记内容"
            placeholder="我的预测、实际结果、出错的原因…"
            value={v}
            maxLength={24000}
            onChange={(e) => save(e.target.value)}
            autoFocus
          />
          <div className="between">
            <small>{v.length} / 24000</small>
            {summary && (
              <Button
                variant="ghost"
                onClick={() => save((v + (v ? '\n' : '') + summary + '\n').slice(0, 24000))}
              >
                插入当前数据
              </Button>
            )}
            <Button icon={Check} onClick={() => setOpen(false)}>
              完成
            </Button>
          </div>
        </Modal>
      )}
    </>
  );
}
export function FileButton({
  accept,
  label,
  onFile,
  className = '',
  variant = 'outline',
  max = 12 * 1024 * 1024,
  onError,
}) {
  const ref = useRef();
  return (
    <>
      <input
        hidden
        type="file"
        ref={ref}
        accept={accept}
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          try {
            if (file.size > max)
              throw Error('文件过大，请选择小于 ' + Math.floor(max / 1024 / 1024) + ' MB 的文件。');
            await onFile(await file.text(), file.name);
          } catch (err) {
            onError?.(err.message);
          }
        }}
      />
      <Button icon={FileUp} variant={variant} className={className} onClick={() => ref.current.click()}>
        {label}
      </Button>
    </>
  );
}
