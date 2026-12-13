import { useState, useEffect } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  LockKeyhole,
  HardDriveDownload,
  FilePenLine,
  BookOpen,
  RotateCcw,
  Terminal,
  Activity,
  Timer,
  Link2,
  Check,
  ChevronRight,
  CircuitBoard,
  CodeXml,
  ScanLine,
  Cpu,
  Lightbulb,
} from 'lucide-react';
import { Brand, Chip } from '../components/Chip.jsx';
import { Button, IB, Modal, sign } from '../components/common.jsx';
import { sta } from '../models/timing.mjs';
import { intros, publicLink, skewHint } from '../models/introductions.mjs';
import { SwitchGate, PulsePlot, TimingPlot } from '../components/TryGraphs.jsx';
import dataset from '../data/first-samples.json';
import '../styles/first.css';

export function CopyLink({ route, short = false }) {
  const link = publicLink(route);
  const [ok, setOk] = useState(false),
    [manual, setManual] = useState(false);
  useEffect(() => {
    if (!ok) return;
    const timer = setTimeout(() => setOk(false), 2200);
    return () => clearTimeout(timer);
  }, [ok]);
  if (!link) return null;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setOk(true);
    } catch {
      setManual(true);
    }
  };
  return (
    <>
      {short ? (
        <IB
          label={ok ? '已复制公开题目链接' : '复制公开题目链接，不含个人记录'}
          onClick={copy}
          icon={ok ? Check : Link2}
        />
      ) : (
        <button className="trial-copy" onClick={copy}>
          {ok ? <Check size={15} /> : <Link2 size={15} />}
          {ok ? '已复制链接' : '复制题目链接'}
        </button>
      )}
      {manual && (
        <Modal title="分享这一题" onClose={() => setManual(false)}>
          <p>复制下方公开地址。链接只打开题目，不含你的代码、答案或学习记录。</p>
          <input
            aria-label="题目链接"
            value={link}
            readOnly
            onFocus={(e) => e.target.select()}
            onClick={(e) => e.target.select()}
            autoFocus
          />
        </Modal>
      )}
    </>
  );
}
function Choices({ choices, value, onChange, name = '选择答案' }) {
  return (
    <div className="trial-picks" role="group" aria-label={name}>
      {choices.map(([id, label]) => (
        <button key={id} type="button" aria-pressed={id === value} onClick={() => onChange(id)}>
          {label}
        </button>
      ))}
    </div>
  );
}
function Feedback({ ok, children }) {
  return (
    <div role="status" className={'trial-explain ' + (ok ? 'correct' : '')}>
      {ok ? <Check size={17} /> : <Lightbulb size={17} />}
      <p>{children}</p>
    </div>
  );
}
function Next({ onClick, children }) {
  return (
    <Button className="trial-next" onClick={onClick}>
      {children} <ArrowRight size={17} />
    </Button>
  );
}
function Xor({ setStep, step, finish }) {
  const [pick, choose] = useState(null),
    [op, edit] = useState(null),
    [extra, answer] = useState(null);
  const row = pick ?? 1,
    gate = op ?? '|',
    rendered = dataset.gates[gate];
  const expected = dataset.gates['^'];
  const broken = rendered.findIndex((v, i) => v !== expected[i]);
  return (
    <>
      <h2>{['哪组输入会让灯亮错？', '换一个符号，修好这盏灯', '换成三个开关呢？'][step]}</h2>
      {step === 2 ? (
        <>
          <p className="trial-intro">
            现在要求「恰好一个开关打开」才亮。三个输入全是 1，这段代码会让灯亮吗？
          </p>
          <div className="trial-code large">
            assign y = a <em>^</em> b <em>^</em> c;
          </div>
          <Choices
            choices={[
              [1, '会亮'],
              [0, '不会亮'],
            ]}
            value={extra}
            onChange={answer}
          />
          {extra !== null && (
            <Feedback ok={extra === 1}>
              {extra === 1 ? '会亮，和新要求不符。' : '再算一遍。'}1 ^ 1 得 0，再和 1 异或得到
              1。异或检查的是 1 的个数是否为奇数。三个 1 也是奇数。
            </Feedback>
          )}
          {extra === 1 && finish}
        </>
      ) : (
        <>
          <p className="trial-intro">
            {step === 0
              ? '两个开关状态不同时灯才该亮。下面用了「或」运算，任一输入为 1 就会亮。'
              : '试着替换运算符。需要同时满足 00 和 11 灭、01 和 10 亮。'}
          </p>
          <div className="trial-screen">
            <SwitchGate row={row} op={gate} onToggle={choose} />
            <div className="trial-code">
              <span>assign</span> y = a <em>{gate}</em> b;
            </div>
          </div>
          {step === 0 ? (
            <>
              <div className="trial-label">
                拨动开关或选输入 <code>ab</code>
                <small>1 开 · 0 关</small>
              </div>
              <Choices
                name="输入组合"
                choices={['00', '01', '10', '11'].map((bits, i) => [i, <code>{bits}</code>])}
                value={pick}
                onChange={choose}
              />
              {pick !== null && (
                <Feedback ok={pick === 3}>
                  {pick === 3
                    ? '找到了！11 时两个开关相同，灯应该灭。或门只要有一个 1 就输出 1，所以这里亮错了。'
                    : pick === 0
                      ? '00 时两个开关都关着，灯灭，符合要求。再找一组开关状态相同的输入。'
                      : '这组恰好打开了一个开关，灯也亮了。想一想，两个开关同时打开会怎样？'}
                </Feedback>
              )}
              {pick === 3 && <Next onClick={() => setStep(1)}>动手修正</Next>}
            </>
          ) : (
            <>
              <Choices
                name="运算符"
                choices={[
                  ['&', '& 与'],
                  ['|', '| 或'],
                  ['^', '^ 异或'],
                ]}
                value={op}
                onChange={(value) => {
                  edit(value);
                  const first = dataset.gates[value].findIndex((v, i) => v !== expected[i]);
                  choose(first === -1 ? 3 : first);
                }}
              />
              {op !== null && (
                <Feedback ok={broken === -1}>
                  {broken === -1
                    ? '4 组全部匹配。异或在两个输入不同时输出 1。'
                    : `输入 ${['00', '01', '10', '11'][broken]} 时，期望 ${expected[broken]}，实际 ${rendered[broken]}。${op === '&' ? '与门需要两个 1 才亮，漏掉了只开一个的情况。' : '或门仍会让 11 亮起来。'}`}
                </Feedback>
              )}
              {broken === -1 && <Next onClick={() => setStep(2)}>换个条件再试</Next>}
            </>
          )}
        </>
      )}
    </>
  );
}

function Glitch({ step, setStep, finish }) {
  const [pick, choose] = useState(null),
    [repair, setRepair] = useState(null),
    [extra, answer] = useState(null);
  return (
    <>
      <h2>{['切换时，灯会一直亮吗？', '加一条不会断的路径', '把延迟改成一样长呢？'][step]}</h2>
      <p className="trial-intro">
        {
          [
            'Y = AB + (¬A)C。B、C 都为 1，A 从 1 变 0。切换前后 Y 都是 1。看两条支路，猜猜中间会怎样。',
            'AB 先变低，(¬A)C 过了 4 ns 才变高。哪一项能在 B = C = 1 时补上这段空隙，又不改变真值表？',
            '假设两条支路同时完成切换，其他条件不变。这次原电路还会产生这段低脉冲吗？',
          ][step]
        }
      </p>
      {step < 2 ? (
        <div className="trial-screen">
          <PulsePlot fixed={step === 1 && repair === 'bc'} mask={step === 0 && pick === null} />
        </div>
      ) : (
        <div className="trial-code large">
          AB ↓ &nbsp; <em>同时</em> &nbsp; (¬A)C ↑
        </div>
      )}
      {step === 0 ? (
        <>
          <Choices
            choices={[
              [0, '一直亮'],
              [1, '会短暂熄灭'],
            ]}
            value={pick}
            onChange={choose}
          />
          {pick !== null && (
            <Feedback ok={pick === 1}>
              {pick === 1 ? '判断正确。' : '真值表只能告诉你稳定值。'}相对 A 下降沿，Y 在 +2 ns 下降，+6 ns
              恢复。逻辑低脉冲宽 4 ns，肉眼难以看到。
            </Feedback>
          )}
          {pick !== null && <Next onClick={() => setStep(1)}>试着消除毛刺</Next>}
        </>
      ) : step === 1 ? (
        <>
          <Choices
            choices={[
              ['ab', 'A·B'],
              ['bc', 'B·C'],
              ['ac', '¬A·C'],
            ]}
            value={repair}
            onChange={setRepair}
          />
          {repair && (
            <Feedback ok={repair === 'bc'}>
              {repair === 'bc'
                ? 'BC 不经过 A，切换时始终为 1。BC 成立时原式也一定为 1，所以八组稳态值全部不变。'
                : '这一项就在原电路中，也随 A 改变。试试只用两个保持稳定的输入。'}
            </Feedback>
          )}
          {repair === 'bc' && <Next onClick={() => setStep(2)}>换个延迟再试</Next>}
        </>
      ) : (
        <>
          <Choices
            choices={[
              [1, '会'],
              [0, '不会'],
            ]}
            value={extra}
            onChange={answer}
          />
          {extra !== null && (
            <Feedback ok={extra === 0}>
              {extra === 0 ? '对。' : '想想两条路径之间还有没有空隙。'}在这次给定切换里，两支路没有同时为 0
              的时间窗，原来的 4 ns 低脉冲就消失了。实际门延迟可能随工艺、温度变化。
            </Feedback>
          )}
          {extra === 0 && finish}
        </>
      )}
    </>
  );
}

function Skew({ step, setStep, finish }) {
  const [pick, choose] = useState(null),
    [s, setS] = useState(0),
    [tried, setTried] = useState(false);
  const t = step === 2 ? 900 : 1000;
  const m = sta({ s, t });
  const solved = m.margin === m.best;
  return (
    <>
      <h2>{['捕获时钟晚到，会怎样？', '给两项检查都留足余量', '周期缩短 100 ps，还能过吗？'][step]}</h2>
      <p className="trial-intro">
        {
          [
            '周期为 1000 ps，偏斜为 0。假定数据路径不变，捕获时钟晚到 80 ps，两项余量会怎么变？',
            '偏斜 = 捕获时钟到达时间 − 发射时钟到达时间。拖动滑块，让两项余量里较小的那一个尽可能大。',
            '周期变为 900 ps。保持检查仍看同一拍。重新调整偏斜，让建立和保持余量都不小于零。',
          ][step]
        }
      </p>
      <div className="trial-screen">
        <TimingPlot s={s} t={t} />
      </div>
      {step === 0 ? (
        <>
          <Choices
            choices={[
              [0, '都增大'],
              [1, '建立增，保持减'],
              [2, '建立减，保持增'],
            ]}
            value={pick}
            onChange={(i) => {
              choose(i);
              setS(80);
            }}
          />
          {pick !== null && (
            <Feedback ok={pick === 1}>
              {pick === 1 ? '对。' : '注意两项变化的方向。'}下一拍更晚采样，最慢路径多了 80
              ps。当前拍也更晚采样，新数据要再晚 80 ps 才能避免抢先到达。
            </Feedback>
          )}
          {pick !== null && (
            <Next
              onClick={() => {
                setS(0);
                setStep(1);
              }}
            >
              自己调偏斜
            </Next>
          )}
        </>
      ) : (
        <>
          <label className="trial-range">
            时钟偏斜 <b className="mono">{sign(s)} ps</b>
            <input
              type="range"
              min="0"
              max="160"
              step="10"
              value={s}
              aria-valuetext={s + ' ps'}
              onChange={(e) => {
                setS(+e.target.value);
                setTried(true);
              }}
            />
          </label>
          <div className="trial-math">Setup = {t - 1030} + s　·　Hold = 130 − s</div>
          {tried && <Feedback ok={solved}>{skewHint(t, s)}</Feedback>}
          {solved &&
            tried &&
            (step === 1 ? (
              <Next
                onClick={() => {
                  setStep(2);
                  setTried(false);
                }}
              >
                试试更短的周期
              </Next>
            ) : (
              finish
            ))}
        </>
      )}
    </>
  );
}

export function MiniLab({ id = 'xor', onPractice }) {
  const [step, setStep] = useState(0),
    [round, restart] = useState(0);
  const index = Math.max(
      0,
      intros.findIndex((item) => item.id === id),
    ),
    current = intros[index],
    Play = [Xor, Glitch, Skew][index];
  const finish = (
    <div className="trial-done">
      <Button onClick={() => onPractice(current)}>
        {' '}
        {current.action}
        <ArrowRight size={16} />
      </Button>
      <a href={'#' + current.read} className="link">
        {current.readName}
        <ChevronRight size={15} />
      </a>
    </div>
  );
  return (
    <section className="trial-box" aria-label="三步小实验">
      <div className="trial-tabs" role="group" aria-label="选择小实验">
        {intros.map((item, i) => {
          const Icon = [Terminal, Activity, Timer][i];
          return (
            <a key={item.id} href={'#try/' + item.id} aria-current={index === i ? 'page' : undefined}>
              <Icon size={17} />
              {item.name}
            </a>
          );
        })}
      </div>
      <div className="trial-body">
        <div className="trial-progress">
          <div>
            <span>0{step + 1} / 03</span>
            {['先猜一猜', '动手修改', '举一反三'][step]}
          </div>
          <button
            onClick={() => {
              restart(round + 1);
              setStep(0);
            }}
          >
            <RotateCcw size={13} />
            重来
          </button>
        </div>
        <Play key={round} step={step} setStep={setStep} finish={finish} />
        <div className="trial-source">
          <span>
            {index === 2
              ? '单路径教学模型'
              : index === 1
                ? 'Icarus 实测 · 以 A 下降沿为 0'
                : 'Icarus 预先仿真 · 可自行复测'}
          </span>
          <CopyLink route={'try/' + current.id} />
        </div>
      </div>
    </section>
  );
}

export function Welcome({ id, account, accountLabel, onPractice }) {
  const web = !!document.querySelector('meta[name="silicon-engine"]');
  const [materials, openMaterials] = useState(false);
  useEffect(() => openMaterials(false), [id]);
  return (
    <main className="start-page">
      <header className="start-head">
        <a href="#try/xor" aria-label="硅阶实验室">
          <Brand />
        </a>
        <nav aria-label="快速进入">
          <a href="#learn">系统课程</a>
          <a href="#catalog">交互实验</a>
          <a href="#rtl">RTL 练习</a>
          <a href="#cases">时序诊断</a>
        </nav>
        <div className="start-buttons">
          <button className="start-auth" onClick={account}>
            <LockKeyhole size={16} />
            {accountLabel}
          </button>
          <Button to="home">
            进入工作台 <ArrowUpRight size={16} />
          </Button>
        </div>
      </header>
      <section className="start-main">
        <section className="start-hero">
          <div className="start-pitch">
            <div className="start-kicker">
              <i />
              数字 IC 交互实验室
            </div>
            <h1>
              从一盏灯，
              <br />
              <span>到一颗芯片。</span>
            </h1>
            <p>
              写 Verilog、看波形、调时序。
              <br className="start-br" />
              打开浏览器，先做一道小实验。
            </p>
          </div>
          <Chip />
          <div className="start-scope">
            {[
              ['46', '节课程', 'learn'],
              ['30', '个交互实验', 'catalog'],
              ['24', '道 RTL 题', 'rtl'],
            ].map(([n, title, l]) => (
              <a key={l} href={'#' + l}>
                <b>{n}</b>
                {title}
              </a>
            ))}
          </div>
        </section>
        <MiniLab key={id} id={id} onPractice={onPractice} />
      </section>
      <section className="start-more">
        <header>
          <h2>接下来想练什么？</h2>
          <a href="#check">
            测测从哪开始 <ArrowRight size={15} />
          </a>
        </header>
        <div>
          {[
            [CircuitBoard, '搭逻辑电路', '点按开关，对照真值表', 'lab/1'],
            [CodeXml, '修一行 Verilog', '从第一个失败输入查原因', 'rtl/1'],
            [ScanLine, '读时序报告', '找出余量最小的路径', 'cases'],
            [Cpu, '做 ACC8+ 项目', '从控制逻辑到多场景修复', 'project'],
          ].map(([Icon, title, desc, l]) => (
            <a key={l} href={'#' + l}>
              <Icon size={23} />
              <div>
                <b>{title}</b>
                <small>{desc}</small>
              </div>
              <ChevronRight size={16} />
            </a>
          ))}
        </div>
      </section>
      <footer className="start-footer">
        <p>免注册体验 · 进度暂存在本页，注册后加密保存在当前浏览器。代码在本机运行。</p>
        <div className="start-links">
          {web && (
            <button type="button" className="start-materials" onClick={() => openMaterials(true)}>
              <FilePenLine size={15} />
              课堂练习
            </button>
          )}
          {web && (
            <a href="./downloads/Silicon-Lab.html" download>
              <HardDriveDownload size={15} />
              离线版
            </a>
          )}
          {web ? (
            <a href="./downloads/Silicon-Lab-source.zip" download>
              <CodeXml size={15} />
              完整源码
            </a>
          ) : (
            <a href="https://github.com/mylinxi/Silicon-lab" target="_blank" rel="noreferrer">
              GitHub
            </a>
          )}
          <a href="#reference">
            <BookOpen size={15} />
            工程速查
          </a>
        </div>
      </footer>
      {web && materials && (
        <Modal title="课堂练习 · 约 20 分钟" onClose={() => openMaterials(false)}>
          <p className="sub">
            先猜结果，再用网页验证。题目可以点击或扫码打开。练习单可在支持表单的 PDF
            阅读器里填写，也能打印手写。
          </p>
          <div className="stack-tight">
            <a
              className="btn primary"
              href="./downloads/Silicon-Lab-Worksheet.pdf"
              download="硅阶实验室-学生练习单.pdf"
            >
              <FilePenLine size={17} />
              下载学生练习单
            </a>
            <a
              className="btn outline"
              href="./downloads/Silicon-Lab-Answers.pdf"
              download="硅阶实验室-参考答案与复测.pdf"
            >
              <BookOpen size={17} />
              下载参考答案与复测
            </a>
          </div>
          <div className="row">
            {intros.map((item, i) => (
              <a
                className="link"
                href={'#try/' + item.id}
                key={item.id}
                onClick={() => openMaterials(false)}
              >
                {'0' + (i + 1) + ' ' + item.name}
              </a>
            ))}
          </div>
          <small>建议用 5 分钟找输入反例、7 分钟观察毛刺、8 分钟平衡时序余量。</small>
        </Modal>
      )}
    </main>
  );
}
