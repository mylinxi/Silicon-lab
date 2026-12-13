import { useState, useEffect, useRef, useCallback, useMemo, Component } from 'react';
import { createRoot } from 'react-dom/client';
import {
  LayoutDashboard,
  BookOpen,
  Waypoints,
  FlaskConical,
  CodeXml,
  Activity,
  Workflow,
  Cpu,
  BookMarked,
  History,
  ClipboardList,
  FileChartColumn,
  Menu,
  Search,
  LockKeyhole,
  LogOut,
  Compass,
  ChevronRight,
  Sun,
  Moon,
  ShieldCheck,
  PanelLeftClose,
  PanelLeftOpen,
  HardDriveDownload,
  Check,
} from 'lucide-react';
import { ReturnToCode } from './components/Diagnosis.jsx';
import { retryQueue } from './models/tutor.mjs';
import { initialState } from './models/vault.mjs';
import { Welcome, CopyLink } from './pages/FirstLab.jsx';
import { intros, canLink } from './models/introductions.mjs';
import { Auth } from './pages/Auth.jsx';
import { Home, CourseList, Lesson, Chapter } from './pages/Study.jsx';
import { Practice } from './components/Quiz.jsx';
import { Brand } from './components/Chip.jsx';
import {
  Button,
  IB,
  Meter,
  Modal,
  Notice,
  Empty,
  SearchBox,
  LabContext,
  today,
  go,
  download,
} from './components/common.jsx';
import {
  searchIndex,
  findTitle,
  routes,
  totalTasks,
  recordVisit,
  reviewList,
  examDue,
} from './models/progress.mjs';
import './styles/base.css';
import './styles/auth.css';
import './styles/shell.css';
import { RTLList, RTLProblem, Playground } from './pages/RTL.jsx';
import './styles/editor.css';
import { Catalog, Lab } from './pages/Labs.jsx';
import './styles/labs.css';
import { Exam } from './pages/Exams.jsx';

import { MapPage, Reference, Records, Review } from './pages/Library.jsx';
import './styles/library.css';
import { Cases, CaseStudy, Report } from './pages/Timing.jsx';

import { Builder } from './pages/Builder.jsx';

import { Project } from './pages/Project.jsx';

const aliases = {
  'academy/map': 'map',
  'academy/project': 'project',
  'academy/flow': 'reference',
  'academy/gaps': 'records',
  'practice/check': 'check',
  studio: 'project',
  academy: 'learn',
  build: 'builder',
  diagnosis: 'cases',
  progress: 'records',
  practice: 'review',
};
const navigate = () => {
  const hash =
    location.hash
      .slice(1)
      .split('?')[0]
      .replace(/^\/+|\/+$/g, '') || 'try/xor';
  return Object.hasOwn(aliases, hash) ? aliases[hash] : hash.replace(/^learn\/(\d+)-test$/, 'exam/$1');
};
const list = [
  [
    '学习',
    [
      [0, LayoutDashboard],
      [1, BookOpen],
      [2, Waypoints],
      [13, Compass],
    ],
  ],
  [
    '实验与项目',
    [
      [3, FlaskConical],
      [4, CodeXml],
      [5, Activity],
      [6, Workflow],
      [7, FileChartColumn],
      [8, ClipboardList],
      [9, Cpu],
    ],
  ],
  [
    '个人',
    [
      [10, History],
      [11, BookMarked],
      [12, BookOpen],
    ],
  ],
];
const parents = { lesson: 'learn', lab: 'catalog', exam: 'learn', quiz: 'review', case: 'cases' };
const bounds = { lesson: 46, lab: 30, exam: 10, learn: 10, rtl: 24, case: 6 };
function content(key, arg) {
  const id = Number(arg);
  if (
    bounds[key] &&
    (arg || !['rtl', 'learn'].includes(key)) &&
    (!Number.isInteger(id) || id < 1 || id > bounds[key])
  )
    return <Missing />;
  switch (key) {
    case 'home':
      return <Home />;
    case 'learn':
      return id ? <Chapter id={id} /> : <CourseList />;
    case 'lesson':
      return <Lesson id={id} />;
    case 'check':
      return <Practice check />;
    case 'quiz':
      return <Practice id={arg} />;
    case 'rtl':
      return id ? <RTLProblem id={id} /> : <RTLList />;
    case 'simulate':
      return <Playground />;
    case 'catalog':
      return <Catalog />;
    case 'lab':
      return <Lab id={id} />;
    case 'exam':
      return <Exam id={id} />;
    case 'map':
      return <MapPage />;
    case 'reference':
      return <Reference />;
    case 'review':
      return <Review />;
    case 'records':
      return <Records />;
    case 'cases':
      return <Cases />;
    case 'case':
      return <CaseStudy id={id} />;
    case 'report':
      return <Report />;
    case 'builder':
      return <Builder />;
    case 'project':
      return <Project />;
    default:
      return <Missing />;
  }
}
function Missing() {
  return (
    <section className="card stack">
      <h2>找不到这个页面</h2>
      <p>请检查链接，或从学习路线重新进入。</p>
      <Button to="home">返回工作台</Button>
    </section>
  );
}
class Boundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(e) {
    console.error('页面未能显示', e.message);
  }
  render() {
    return this.state.failed ? (
      <div className="card stack">
        <Notice kind="error">此页面未能正常显示，已保留当前学习记录。</Notice>
        <Button to="home">回到工作台</Button>
      </div>
    ) : (
      this.props.children
    );
  }
}
function Find({ close }) {
  const [q, query] = useState('');
  const s = q.trim().toLowerCase();
  const hits = useMemo(
    () =>
      s
        ? searchIndex
            .map((e) => [
              e,
              e.title.toLowerCase().includes(s) ? 2 : (e.kind + e.keys).toLowerCase().includes(s) ? 1 : 0,
            ])
            .filter((x) => x[1])
            .sort((a, b) => b[1] - a[1])
            .map((x) => x[0])
            .slice(0, 40)
        : searchIndex.slice(0, 14),
    [s],
  );
  return (
    <Modal title="搜索实验室" onClose={close} wide>
      <div
        className="stack"
        onKeyDown={(e) => {
          if (e.key === 'Enter' && e.target.tagName === 'INPUT' && hits[0]) {
            go(hits[0].link);
            close();
          }
        }}
      >
        <SearchBox value={q} onChange={query} placeholder="输入关键词，如 反压、RTL、CPPR" autoFocus />
        <div className="search-results">
          {!hits.length ? (
            <Empty>没有匹配的项目，请试试其他关键词。</Empty>
          ) : (
            hits.map((x) => (
              <a className="list-row" href={'#' + x.link} key={x.link} onClick={close}>
                <span className="tag">{x.kind}</span>
                <b className="grow">{x.title}</b>
                <ChevronRight size={16} />
              </a>
            ))
          )}
        </div>
      </div>
    </Modal>
  );
}
function Workspace({ session, onExit, onEnter }) {
  const { guest } = session;
  const [profile, replace] = useState(session.profile),
    [route, routeTo] = useState(navigate),
    [backLink, bridge] = useState(null),
    [mobile, menu] = useState(false),
    [mini, compact] = useState(false),
    [modal, show] = useState(''),
    [msg, message] = useState(''),
    [saveStatus, status] = useState('saved'),
    [problem, warn] = useState('');
  const live = useRef(profile),
    pending = useRef(Promise.resolve(true)),
    timer = useRef(),
    step = useRef(0),
    dirty = useRef(false);
  const [key, arg] = route.split('/'),
    active = parents[key] || key;
  const trial = intros.find((i) => route === 'try/' + i.id);
  const dark = profile.theme === 'dark';
  const toast = useCallback((s) => {
    message(s);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => message(''), 2300);
  }, []);
  const update = useCallback(
    (fn) => {
      const previous = live.current;
      const next = typeof fn === 'function' ? fn(previous) : fn;
      if (next === previous) return;
      live.current = next;
      replace(next);
      if (!session.guest) {
        dirty.current = true;
        const turn = ++step.current;
        status('saving');
        pending.current = session
          .save(next)
          .then(() => {
            if (turn === step.current) {
              dirty.current = false;
              status('saved');
              warn('');
            }
            return true;
          })
          .catch((err) => {
            status('failed');
            warn(err.message);
            return false;
          });
      }
    },
    [session],
  );
  const set = useCallback(
    (name, value) =>
      update((p) => ({ ...p, [name]: typeof value === 'function' ? value(p[name]) : value })),
    [update],
  );
  const put = useCallback(
    (field, k, value) =>
      set(field, (o) => ({ ...o, [k]: typeof value === 'function' ? value(o[k]) : value })),
    [set],
  );
  async function backup() {
    if (guest) {
      show('create');
      return;
    }
    try {
      const data = await session.backup(live.current);
      download('silicon-progress-' + today() + '.silicon', data, 'application/json');
      toast('已生成本地加密备份');
    } catch {
      warn('无法准备备份，请检查浏览器的存储权限。');
    }
  }
  async function lock(force = false) {
    if (!guest && !force) {
      const saved = await pending.current;
      if (!saved || dirty.current) {
        show('exit');
        return;
      }
    }
    history.replaceState(null, '', location.pathname + location.search);
    onExit();
  }
  useEffect(() => {
    document.documentElement.dataset.theme = trial ? 'light' : profile.theme;
    return () => {
      document.documentElement.dataset.theme = 'light';
    };
  }, [profile.theme, trial]);
  useEffect(() => {
    document.title = (trial ? trial.topic : findTitle(route)) + ' · 硅阶实验室';
    menu(false);
    if (backLink && backLink.to !== route) bridge(null);
    show('');
    window.scrollTo(0, 0);
    if (
      ['lesson', 'lab', 'rtl', 'case', 'project', 'builder', 'simulate', 'exam', 'report'].includes(key) &&
      (!['lesson', 'lab', 'rtl', 'case', 'exam'].includes(key) || arg)
    )
      update((p) => recordVisit(p, route, today()));
  }, [route]);
  useEffect(() => {
    const nav = () => {
        const next = navigate();
        routeTo(next);
      },
      keys = (e) => {
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
          e.preventDefault();
          show((v) => (v ? '' : 'search'));
        }
        if (e.key === 'Escape') menu(false);
      };
    const prevent = (e) => {
      if (dirty.current) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    addEventListener('hashchange', nav);
    addEventListener('keydown', keys);
    addEventListener('beforeunload', prevent);
    return () => {
      clearTimeout(timer.current);
      removeEventListener('hashchange', nav);
      removeEventListener('keydown', keys);
      removeEventListener('beforeunload', prevent);
    };
  }, []);
  // No session key is written to disk. A successful lock drops the component
  // holding it, exactly like signing out. A stale tab never discards unsaved edits.
  useEffect(() => {
    if (guest) return;
    const minutes = profile.flags?.autoLock ?? 30;
    if (!minutes) return;
    const timeout = minutes * 60000;
    let last = Date.now(),
      id,
      closed = false;
    const check = async () => {
      if (closed) return;
      const remaining = timeout - (Date.now() - last);
      if (remaining > 0) {
        id = setTimeout(check, remaining + 30);
        return;
      }
      if ((await pending.current) && !dirty.current && !closed && Date.now() - last >= timeout) {
        closed = true;
        history.replaceState(null, '', location.pathname + location.search);
        onExit(true);
      } else if (!closed) {
        id = setTimeout(check, 60000);
      }
    };
    const activity = () => {
      if (Date.now() - last >= timeout) {
        clearTimeout(id);
        check();
      } else last = Date.now();
    };
    const checkVisibility = () => {
      if (!document.hidden) {
        clearTimeout(id);
        check();
      }
    };
    const events = ['pointerdown', 'keydown', 'input', 'wheel', 'touchstart'];
    events.forEach((name) => document.addEventListener(name, activity, { passive: true, capture: true }));
    document.addEventListener('visibilitychange', checkVisibility);
    id = setTimeout(check, timeout);
    return () => {
      closed = true;
      clearTimeout(id);
      events.forEach((name) => document.removeEventListener(name, activity, true));
      document.removeEventListener('visibilitychange', checkVisibility);
    };
  }, [guest, profile.flags?.autoLock]);
  if (trial) {
    const hasWork =
      !guest ||
      profile.last ||
      Object.keys(profile.answers).length ||
      Object.keys(profile.notes).length ||
      Object.keys(profile.read).length ||
      Object.keys(profile.stars).length ||
      Object.keys(profile.drafts).length;
    const enterAccount = () => {
      if (hasWork) {
        if (guest) show('create');
        else go('records');
        return;
      }
      history.replaceState(null, '', location.pathname + location.search);
      onExit(false, true);
    };
    return (
      <Boundary>
        <Welcome
          id={trial.id}
          account={enterAccount}
          accountLabel={hasWork ? (guest ? '保存进度' : '我的学习') : '登录 / 注册'}
          onPractice={(item) => {
            if (item.id === 'xor') put('drafts', 1, (d) => ({ ...d, assisted: true }));
            go(item.practice);
          }}
        />
        {modal === 'create' && guest && (
          <Auth
            seed={profile}
            close={() => show('')}
            onEnter={(session) => {
              onEnter(session);
              go('home');
            }}
          />
        )}
      </Boundary>
    );
  }
  const due = reviewList(profile).length + examDue(profile).length + retryQueue(profile).length;
  const context = {
    route,
    bridge,
    profile,
    update,
    put,
    set,
    toast,
    backup,
    guest,
    show,
    session,
    lock,
    saveStatus,
  };
  return (
    <LabContext.Provider value={context}>
      <div className={'shell ' + (mobile ? 'opened ' : '') + (mini ? 'mini' : '')}>
        {mobile && <button className="scrim" aria-label="关闭目录" onClick={() => menu(false)} />}
        <aside className="sidebar">
          <a href="#home" className="nav-brand" aria-label="硅阶实验室" onClick={() => menu(false)}>
            <Brand />
          </a>
          <nav>
            {list.map(([group, items]) => (
              <div className="nav-block" key={group}>
                <h4>{group}</h4>
                {items.map(([n, Icon]) => {
                  const [href, title] = routes[n];
                  return (
                    <a
                      key={n}
                      aria-current={active === href ? 'page' : undefined}
                      title={title}
                      href={'#' + href}
                      onClick={() => menu(false)}
                    >
                      <Icon size={18} />
                      <span>{title}</span>
                      {n === 10 && due > 0 ? <b>{due}</b> : null}
                    </a>
                  );
                })}
              </div>
            ))}
          </nav>
          <div className="sidebar-bottom">
            <div className="between">
              <span>实验任务</span>
              <span className="mono">{totalTasks(profile)}/60</span>
            </div>
            <Meter v={totalTasks(profile)} max={60} />
            <button
              className="user-entry"
              title="账号和备份"
              onClick={() => {
                menu(false);
                show('account');
              }}
            >
              <i>{profile.name.slice(0, 1).toUpperCase()}</i>
              <div>
                <b>{profile.name}</b>
                <small>{guest ? '临时体验' : '本机账号'}</small>
              </div>
              <ChevronRight size={16} />
            </button>
          </div>
        </aside>
        <div className="workspace">
          <header className="topbar">
            <div className="row nowrap grow">
              <IB icon={Menu} className="mobile-only" label="打开目录" onClick={() => menu(true)} />
              <IB
                icon={mini ? PanelLeftOpen : PanelLeftClose}
                className="desktop-only"
                label={mini ? '展开侧栏' : '收起侧栏'}
                onClick={() => compact(!mini)}
              />
              <div className="breadcrumbs">
                <a href="#home">数字 IC</a>
                <ChevronRight size={15} />
                <a href={'#' + active}>{findTitle(active)}</a>
                {arg && key !== 'quiz' && (
                  <>
                    <ChevronRight size={15} />
                    <span>{findTitle(route)}</span>
                  </>
                )}
              </div>
            </div>
            <div className="row nowrap actions">
              <CopyLink route={route} key={route} short />
              <button className="quick-search" onClick={() => show('search')} aria-label="搜索">
                <Search size={17} />
                <span>搜索课程与实验</span>
                <kbd>⌘ K</kbd>
              </button>
              <IB
                label={dark ? '浅色模式' : '深色模式'}
                icon={dark ? Sun : Moon}
                onClick={() => set('theme', dark ? 'light' : 'dark')}
              />
              <span className="divider" />
              {guest ? (
                <Button variant="soft" icon={LockKeyhole} className="sm" onClick={() => show('create')}>
                  注册保存
                </Button>
              ) : (
                <button className="save-badge" onClick={() => show('account')} title="本机账号与备份">
                  <ShieldCheck size={17} />
                  <span>
                    {saveStatus === 'failed'
                      ? '未保存'
                      : saveStatus === 'saving'
                        ? '正在保存'
                        : '本机已保存'}
                  </span>
                </button>
              )}
              <IB label="退出账号" icon={LogOut} onClick={() => show('exit')} />
            </div>
          </header>
          {problem && (
            <div className="save-error">
              <Notice kind="error">
                {problem}　
                <button className="text-btn" onClick={backup}>
                  导出备份
                </button>
              </Notice>
            </div>
          )}
          <main
            className={'main ' + (['rtl', 'simulate', 'builder'].includes(key) ? 'workbench' : '')}
            key={route}
          >
            {backLink?.to === route && <ReturnToCode route={backLink.route} onClick={() => bridge(null)} />}
            <Boundary>{content(key, arg)}</Boundary>
          </main>
        </div>
        {modal === 'search' && <Find close={() => show('')} />}
        {modal === 'create' && <Auth seed={profile} close={() => show('')} onEnter={onEnter} />}
        {modal === 'account' && (
          <Modal title="账号和备份" onClose={() => show('')}>
            <h3>{profile.name}</h3>
            <p className="sub">
              {guest
                ? '临时体验的内容在本次页面关闭时清除，注册可保留当前进度。'
                : '进度、代码和笔记加密保存在当前浏览器。请在移动文件、清理浏览器或换设备之前导出备份。'}
            </p>
            <Button icon={guest ? LockKeyhole : HardDriveDownload} onClick={backup}>
              {guest ? '注册并保存进度' : '导出加密备份'}
            </Button>
            {guest && (
              <Button variant="outline" onClick={() => show('switch')}>
                登录已有本机账号
              </Button>
            )}
            <Button variant="outline" to="records" onClick={() => show('')}>
              学习记录与笔记
            </Button>
            <Button variant="ghost" icon={LogOut} onClick={() => show('exit')}>
              退出
            </Button>
          </Modal>
        )}
        {modal === 'switch' && guest && (
          <Modal title="切换到已有账号？" onClose={() => show('')}>
            <p className="sub">
              登录后将打开该账号的记录。本页访客进度无法自动合并到已有账号。要保留这次练习，可先注册新账号。
            </p>
            <div className="row">
              <Button onClick={backup}>保存访客进度</Button>
              <Button variant="outline" onClick={() => onExit(false, true)}>
                清除访客进度并登录
              </Button>
            </div>
          </Modal>
        )}
        {modal === 'exit' && (
          <Modal title={guest ? '结束临时体验？' : '退出本机账号？'} onClose={() => show('')}>
            <p className="sub">
              {guest
                ? '退出后，本次临时体验的所有学习记录和代码将清除。可以先注册保留。'
                : problem
                  ? '当前更改尚未写入，建议先导出加密备份。'
                  : '你的学习进度已在本机保存，下次使用相同账号和密码登录即可。'}
            </p>
            <div className="row">
              {(guest || problem) && <Button onClick={backup}>{guest ? '注册保存' : '导出备份'}</Button>}
              <Button variant={guest || problem ? 'outline' : 'primary'} onClick={() => lock(!!problem)}>
                {guest ? '退出并清除' : problem ? '放弃本次修改并退出' : '确认退出'}
              </Button>
            </div>
          </Modal>
        )}
        {msg && (
          <div className="toast" role="status">
            <Check size={17} />
            {msg}
          </div>
        )}
      </div>
    </LabContext.Provider>
  );
}
function App() {
  const [session, setSession] = useState(() => {
      const direct = !!location.hash && canLink(navigate());
      if (!direct) {
        try {
          if (localStorage.getItem('silicon-last-mode') === 'login') return null;
        } catch {}
      }
      return { guest: true, profile: initialState() };
    }),
    [initial, init] = useState(() => {
      try {
        return localStorage.getItem('silicon-last-mode') === 'login' ? 'login' : 'register';
      } catch {
        return 'register';
      }
    }),
    [idle, markIdle] = useState(false);
  const open = (next) => {
    if (!location.hash) history.replaceState(null, '', location.pathname + location.search + '#home');
    if (!next.guest) {
      try {
        localStorage.setItem('silicon-last-mode', 'login');
      } catch {}
    }
    markIdle(false);
    setSession(next);
  };
  return session ? (
    <Workspace
      key={(session.guest ? 'guest' : 'user') + session.profile.created}
      session={session}
      onEnter={open}
      onExit={(expired, loginRequested = false) => {
        markIdle(!!expired);
        setSession(null);
        if (session.guest && !loginRequested) {
          document.title = '硅阶实验室';
          setSession({ guest: true, profile: initialState() });
          return;
        }
        init('login');
        document.title = '登录 · 硅阶实验室';
      }}
    />
  ) : (
    <Auth
      initial={initial}
      idle={idle}
      onEnter={open}
      onTrial={() => {
        history.replaceState(null, '', location.pathname + location.search + '#try/xor');
        open({ guest: true, profile: initialState() });
      }}
    />
  );
}
createRoot(document.getElementById('root')).render(<App />);
