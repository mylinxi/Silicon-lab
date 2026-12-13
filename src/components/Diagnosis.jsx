import { ArrowLeft, BookOpen, FlaskConical, CornerDownLeft } from 'lucide-react';
import { Button, useLab, pad } from './common.jsx';
import { counterexample } from '../models/tutor.mjs';
import { lessons } from '../data/course.mjs';
import { labs } from '../data/labs.mjs';
import { rtlTasks } from '../data/rtl.mjs';
export function Diagnosis({ q, r }) {
  const d = counterexample(q, r),
    { route, bridge } = useLab();
  if (!d) return null;
  const lesson = 'lesson/' + d.lesson,
    lab = 'lab/' + d.lab;
  return (
    <section className="refocus" aria-label="反例排查">
      <div className="refocus-values">
        {d.previous && (
          <div>
            <small>上一拍输出</small>
            <code>{d.previous}</code>
          </div>
        )}
        <div>
          <small>{q.clock ? '当前拍输入' : '出错输入'}</small>
          <code>{d.inputs}</code>
        </div>
        {d.outputs.map((o) => (
          <div key={o.name}>
            <small>{o.name} · 期望 → 实际</small>
            <code>
              {o.expected} → {o.actual}
              {o.width > 1 ? '　差异位 [' + o.bits.join(', ') + ']' : ''}
            </code>
          </div>
        ))}
      </div>
      <p>{d.question}</p>
      <div className="row">
        <Button
          variant="outline"
          className="sm"
          icon={BookOpen}
          to={lesson}
          onClick={() => bridge({ route, to: lesson })}
        >
          {lessons[d.lesson - 1].title}
        </Button>
        <Button
          variant="outline"
          className="sm"
          icon={FlaskConical}
          to={lab}
          onClick={() => bridge({ route, to: lab })}
        >
          实验 {pad(d.lab)} · {labs[d.lab - 1].title}
        </Button>
      </div>
    </section>
  );
}
export function ReturnToCode({ route, onClick }) {
  const q = rtlTasks[Number(route.split('/')[1]) - 1];
  return (
    <aside className="back-to-rtl">
      <Button to={route} variant="soft" className="sm" icon={ArrowLeft} onClick={onClick}>
        回到{q ? '第 ' + pad(q.id) + ' 题 · ' + q.title : '结课项目'}
      </Button>
      <small>继续检查刚才的反例</small>
    </aside>
  );
}

export function RetryList({ items, brief = false }) {
  if (!items.length) return null;
  return (
    <div className="stack-tight">
      {!brief && <h2>等你复测的 RTL 题 · {items.length}</h2>}
      {(brief ? items.slice(0, 1) : items).map(({ id, index, inputs, stage }) => {
        const q = rtlTasks[id - 1];
        return (
          <div className="retry-rtl" key={id}>
            <div>
              <b>
                {brief ? '继续排查 · ' : ''}
                {pad(id)} {q.title}
              </b>
              <small>
                {index
                  ? '上次运行在第 ' + index + (q.clock ? ' 拍' : ' 组') + ' 发现差异　' + inputs
                  : '上次运行停在' + stage + '阶段'}
              </small>
            </div>
            {brief && items.length > 1 && (
              <a className="link" href="#review">
                查看全部 {items.length} 题
              </a>
            )}
            <Button to={'rtl/' + id} variant="outline" icon={CornerDownLeft} className="sm">
              回到代码
            </Button>
          </div>
        );
      })}
    </div>
  );
}
