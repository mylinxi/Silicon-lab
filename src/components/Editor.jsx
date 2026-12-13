import { useState, useRef, useEffect } from 'react';
import {
  EditorView,
  lineNumbers,
  highlightActiveLineGutter,
  highlightActiveLine,
  drawSelection,
  keymap,
  highlightSpecialChars,
} from '@codemirror/view';
import { EditorState } from '@codemirror/state';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { StreamLanguage, bracketMatching, indentUnit } from '@codemirror/language';
import { closeBrackets, closeBracketsKeymap } from '@codemirror/autocomplete';
import { searchKeymap } from '@codemirror/search';
import { verilog } from '@codemirror/legacy-modes/mode/verilog';
import { oneDark } from '@codemirror/theme-one-dark';
import { Play, RotateCcw, Maximize2, Minimize2, FileCode2, Download, Square, Activity } from 'lucide-react';
import { IB, Button, Filter, Modal, Notice, download, useLab, FileButton } from './common.jsx';
import { Diagnosis } from './Diagnosis.jsx';
import { run } from '../models/run.js';
import { judge } from '../models/hdl.mjs';
import { VCD, Wave } from './Wave.jsx';
export function CodeBox({
  value,
  onChange,
  doRun,
  readOnly = false,
  label = 'Verilog 代码',
  tall = false,
  errorLine = 0,
}) {
  const mount = useRef(null),
    view = useRef(),
    callbacks = useRef(),
    sync = useRef(false);
  callbacks.current = { onChange, doRun };
  useEffect(() => {
    const v = new EditorView({
      parent: mount.current,
      state: EditorState.create({
        doc: value,
        extensions: [
          lineNumbers(),
          highlightActiveLineGutter(),
          highlightSpecialChars(),
          history(),
          drawSelection(),
          bracketMatching(),
          closeBrackets(),
          indentUnit.of('  '),
          highlightActiveLine(),
          StreamLanguage.define(verilog),
          oneDark,
          EditorState.tabSize.of(2),
          EditorState.readOnly.of(readOnly),
          EditorView.editable.of(!readOnly),
          EditorView.contentAttributes.of({
            'aria-label': label,
            spellcheck: 'false',
            autocapitalize: 'off',
            autocorrect: 'off',
          }),
          keymap.of([
            {
              key: 'Mod-Enter',
              run: () => {
                callbacks.current.doRun?.();
                return true;
              },
            },
            ...closeBracketsKeymap,
            ...defaultKeymap,
            ...historyKeymap,
            ...searchKeymap,
            indentWithTab,
          ]),
          EditorView.updateListener.of((u) => {
            if (u.docChanged && !sync.current) callbacks.current.onChange?.(u.state.doc.toString());
          }),
        ],
      }),
    });
    view.current = v;
    return () => {
      v.destroy();
      view.current = null;
    };
  }, [readOnly, label]);
  useEffect(() => {
    const v = view.current;
    if (v && value !== v.state.doc.toString()) {
      sync.current = true;
      v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: value } });
      sync.current = false;
    }
  }, [value]);
  useEffect(() => {
    const v = view.current;
    if (errorLine > 0 && errorLine <= v?.state.doc.lines) {
      const line = v.state.doc.line(errorLine);
      v.dispatch({
        selection: { anchor: line.from, head: line.to },
        effects: EditorView.scrollIntoView(line.from, { y: 'center' }),
      });
    }
  }, [errorLine]);
  return <div className={'editor ' + (tall ? 'tall' : '')} ref={mount} />;
}
export function useSimulation() {
  const [busy, setBusy] = useState(false),
    [result, setResult] = useState(null),
    active = useRef(null);
  function clear() {
    active.current?.abort();
    active.current = null;
    setBusy(false);
    setResult(null);
  }
  useEffect(
    () => () => {
      active.current?.abort();
      active.current = null;
    },
    [],
  );
  async function simulate(source, bench, q, rows) {
    if (active.current) return;
    const ac = new AbortController();
    active.current = ac;
    setBusy(true);
    setResult(null);
    try {
      const data = await run(source, bench, ac.signal, (phase) => {
        if (active.current === ac) setBusy(phase);
      });
      if (active.current !== ac) return;
      let r = q ? judge(q, data, rows) : data;
      setResult(r);
      return r;
    } catch (e) {
      if (active.current === ac) setResult({ ok: false, errors: e.message, stage: '仿真' });
    } finally {
      if (active.current === ac) {
        active.current = null;
        setBusy(false);
      }
    }
  }
  return { busy, result, simulate, clear, stop: () => active.current?.abort() };
}
function debugHint(err) {
  if (!err) return '';
  if (/syntax|malformed/i.test(err)) return '检查所示行和上一行，留意分号、配对括号和 begin / end。';
  if (/unknown module|not a port|port .*not|wrong number of ports/i.test(err))
    return '测试台按给定模块名和端口名连接。请核对端口拼写、位宽和顺序。';
  if (/bind|unknown.*variable|not found|undefined/i.test(err))
    return '检查信号是否声明，名称和大小写是否一致。';
  if (/not a valid l-value|not a valid lvalue/i.test(err))
    return '检查过程赋值的目标类型。always 块可向 reg 或合适的 logic 变量赋值。';
  return '可在编译信息中查看设计文件 design.sv 或测试台 tb.sv 的行号。';
}
export function Output({ q, r, busy = false, onlyWave = false }) {
  const block = useRef(null);
  const [tab, select] = useState('check'),
    [mode, change] = useState('bin'),
    [pos, move] = useState(0);
  useEffect(() => {
    select(r?.checks ? 'check' : r?.vcd ? 'vcd' : 'log');
    move(Math.max(0, r?.first ?? 0));
    if (!r || r.stage === '停止') return;
    const req = requestAnimationFrame(() => {
      if (!block.current) return;
      const { top } = block.current.getBoundingClientRect();
      if (top > window.innerHeight - 220 || top < 0)
        block.current.scrollIntoView({
          block: 'start',
          behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
        });
    });
    return () => cancelAnimationFrame(req);
  }, [r]);
  if (busy)
    return (
      <div className="card row">
        <span className="loading" />
        {busy === 'load' ? '正在加载本机仿真组件，首次约 2.6 MB…' : '本机编译与仿真中…'}
      </div>
    );
  if (!r) return null;
  if (!r.ok)
    return (
      <div ref={block} className="card stack-tight output">
        <Notice kind="error">
          <b>{r.stage}未完成。</b>
          {['预处理', '编译', '采样'].includes(r.stage) && debugHint(r.errors)}
        </Notice>
        <pre className="code logs">{r.errors || r.log}</pre>
      </div>
    );
  const data = r.checks,
    selected = data?.[pos],
    first = data?.[r.first];
  const names = (signals) => signals.map((s) => s.name).join('、');
  const rows = data
    ? [
        ...q.inputs.map(({ name }, j) => [name, data.map((v) => v.input[j])]),
        ...q.outputs.flatMap(({ name }, j) => [
          ['期望 ' + name, data.map((v) => v.expected[j]), '#85e9b3'],
          ['实际 ' + name, data.map((v) => v.got[j]), r.pass ? '#8ad5ff' : '#ffbd86'],
        ]),
      ]
    : null;
  const tabs = [
    ...(data ? [['check', '逐点对比']] : []),
    ...(r.vcd ? [['vcd', '原始波形']] : []),
    ['log', '运行日志'],
  ];
  const firstError = first?.expected.findIndex((v, i) => v !== first.got[i]);
  return (
    <div ref={block} className="card stack output">
      {data ? (
        <>
          <div className="between">
            <h3 className={'row ' + (r.pass ? 'good' : 'bad')}>
              <Activity size={19} />
              {r.pass ? '全部通过' : '发现差异'}　{r.passed} / {data.length}
            </h3>
            {!r.pass && first && (
              <Button
                className="sm"
                variant="outline"
                onClick={() => {
                  move(r.first);
                  select('check');
                }}
              >
                定位首个反例
              </Button>
            )}
          </div>
          {first && (
            <Notice kind="error">
              第 {r.first + 1} {q.clock ? '拍' : '组'}，{q.outputs[firstError]?.name} 期望{' '}
              <b className="mono">{first.expected[firstError]}</b>，实际{' '}
              <b className="mono">{first.got[firstError]}</b>。
              {first.got.some((s) => /[xz]/i.test(s))
                ? '存在未知或高阻位，检查初态、驱动和组合分支。'
                : q.clock
                  ? '对照前一拍寄存器的旧值，以及复位和使能的优先级。'
                  : '对照这一行的输入组合，再检查条件是否遗漏。'}
            </Notice>
          )}
          {first && <Diagnosis q={q} r={r} />}
          {r.pass && <Notice kind="ok">给定测试集全部通过。{q.explain}</Notice>}
        </>
      ) : (
        <div className="between">
          <h3 className="good">仿真完成</h3>
          {!r.vcd && <small>未生成 dump.vcd</small>}
        </div>
      )}
      <div className="between">
        <Filter aria="结果视图" value={tab} onChange={select} items={tabs} />
        {tab === 'check' && (
          <Filter
            aria="数值进制"
            value={mode}
            onChange={change}
            items={[
              ['bin', 'BIN'],
              ['dec', 'DEC'],
              ['hex', 'HEX'],
            ]}
          />
        )}
      </div>
      {tab === 'check' && data && (
        <>
          <Wave
            rows={rows}
            selection={pos}
            onSelect={move}
            format={mode}
            match={data.map((v) => v.pass)}
            stepLabel={q.clock ? '拍' : '向量'}
          />
          {selected && (
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    <th>采样</th>
                    <th>输入 · {names(q.inputs)}</th>
                    <th>期望 · {names(q.outputs)}</th>
                    <th>实际</th>
                  </tr>
                </thead>
                <tbody>
                  {data.slice(Math.max(0, pos - 1), pos + 2).map((v, i) => {
                    const k = Math.max(0, pos - 1) + i;
                    return (
                      <tr className={v.pass ? (k === pos ? 'active' : '') : 'fail'} key={k}>
                        <td>
                          {k + 1} {v.pass ? '✓' : '×'}
                        </td>
                        {['input', 'expected', 'got'].map((t) => (
                          <td className="mono" key={t}>
                            {v[t].join(' · ')}
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <small>
            输出按测试台定义的时刻采样，红色列为不一致的样本。
            {q.clock ? '每拍在上升沿后延时 1 个测试台时间单位读取。' : ''}表格始终显示原始二进制。
          </small>
        </>
      )}
      {tab === 'vcd' && r.vcd && <VCD vcd={r.vcd} filename={(q?.mod || 'simulation') + '.vcd'} />}
      {tab === 'log' && (
        <pre className="code logs">
          {[r.errors, r.log].filter(Boolean).join('\n') || '没有控制台输出。'}
        </pre>
      )}
    </div>
  );
}
export function RunButton({ sim, onRun, label = '运行测试', disabled = false }) {
  return sim.busy ? (
    <Button variant="outline" icon={Square} onClick={sim.stop}>
      停止仿真
    </Button>
  ) : (
    <Button disabled={disabled} icon={Play} onClick={onRun}>
      {label}
    </Button>
  );
}
export function Editor({ q, source, bench, onChange, onBench, sim, onRun, reset, files = true }) {
  const [tab, setTab] = useState('design'),
    [big, expand] = useState(false),
    [confirm, ask] = useState(false);
  const { toast } = useLab();
  const tb = tab === 'bench',
    readOnly = tb && !onBench;
  const value = tb ? bench : source,
    stem = (q?.mod || 'design') + (tb ? '_tb' : '');
  const change = tb ? onBench : onChange;
  const ln = sim.result?.errors?.match(tb ? /\/tb\.sv:(\d+)/ : /\/design\.sv:(\d+)/)?.[1];
  useEffect(() => {
    if (!big) return;
    function keys(e) {
      if (e.key === 'Escape') expand(false);
    }
    document.addEventListener('keydown', keys);
    return () => document.removeEventListener('keydown', keys);
  }, [big]);
  return (
    <section className={'editor-wrap ' + (big ? 'fullscreen' : '')}>
      <div className="editor-top between">
        <div className="tabs">
          <button aria-pressed={!tb} onClick={() => setTab('design')}>
            <FileCode2 size={15} />
            design.sv
          </button>
          <button aria-pressed={tb} onClick={() => setTab('bench')}>
            <FileCode2 size={15} />
            tb.sv{!onBench ? ' · 只读' : ''}
          </button>
        </div>
        <div className="row">
          <IB
            size={17}
            icon={Download}
            label="下载当前文件"
            onClick={() => download(stem + '.sv', value)}
          />
          <IB size={17} icon={RotateCcw} label="恢复初始代码" onClick={() => ask(true)} />
          <IB
            size={17}
            icon={big ? Minimize2 : Maximize2}
            label={big ? '缩小编辑器' : '展开编辑器'}
            onClick={() => expand(!big)}
          />
        </div>
      </div>
      <div className="editor-bodies">
        {['design', 'bench'].map((k) => (
          <div key={k} hidden={tab !== k}>
            <CodeBox
              value={k === 'design' ? source : bench}
              onChange={k === 'design' ? onChange : onBench}
              readOnly={k === 'bench' && !onBench}
              doRun={() => {
                if (big) expand(false);
                onRun();
              }}
              label={k === 'design' ? '设计代码' : '测试台代码'}
              tall={!q || big}
              errorLine={tab === k ? Number(ln) : 0}
            />
          </div>
        ))}
      </div>
      <div className="editor-foot between">
        <small>{readOnly ? '测试台由题目提供' : '⌘ / Ctrl + Enter 运行'}</small>
        <div className="row">
          {files && !readOnly && (
            <FileButton
              label="导入"
              variant="ghost"
              className="sm"
              accept=".v,.sv,.txt"
              max={1024 * 1024}
              onError={toast}
              onFile={(s) => {
                if (s.length > 90000) {
                  toast('请导入小于 9 万字符的源码');
                  return;
                }
                change(s);
              }}
            />
          )}
          <RunButton
            sim={sim}
            label={q ? '运行测试' : '运行仿真'}
            onRun={() => {
              if (big) expand(false);
              onRun();
            }}
          />
        </div>
      </div>
      {confirm && (
        <Modal title="恢复初始代码？" onClose={() => ask(false)}>
          <p>当前编辑的代码将被替换，已取得的通过记录会保留。可以先下载当前文件。</p>
          <div className="row">
            <Button
              onClick={() => {
                reset();
                ask(false);
                setTab('design');
              }}
            >
              确认恢复
            </Button>
            <Button variant="outline" onClick={() => ask(false)}>
              取消
            </Button>
          </div>
        </Modal>
      )}
    </section>
  );
}
