# -*- coding: utf-8 -*-
# Запуск: python3 scripts/prohod/stub-baza.py scripts/prohod/olga.json mid|new stub.log (порт 54399).
# mid: Ольга с тремя взятыми текстами и собранным профилем; new: первый заход, текстов и основы нет.
# Заглушка Supabase для прохода кабинета как психолог: /auth/v1/user и простой PostgREST в памяти.
import json, sys, re, uuid, datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qsl, unquote

UID = '11111111-2222-4333-8444-555555555555'
EMAIL = 'etomath4@gmail.com'
now = datetime.datetime.now(datetime.timezone.utc)
def iso(d): return (now - datetime.timedelta(days=d)).isoformat()

olga = json.load(open(sys.argv[1]))
scen = sys.argv[2] if len(sys.argv) > 2 else 'mid'
prof = dict(olga['profile'])
prof.update({'user_id': UID, 'full_name': 'Ольга Северина', 'author_gender': 'f', 'new_pipeline': True, 'created_at': iso(20),
             'tone_verbal': 'Говорю спокойно и прямо, без терминов', 'carousel_my_design': None, 'carousel_name': None, 'carousel_about': None, 'instagram_handle': None, 'carousel_photos': [], 'avatar_path': None, 'client_pain_phrases': ['Я опять все испортила', 'Со мной что-то не так']})
plan = olga['plan']
if scen == 'new':
    plan = {'versiya': 'v2', 'propuski': [], 'ritm': None}

def post(i, d, pub, tema, kod, slot=None):
    return {'id': str(uuid.UUID(int=1000 + i)), 'user_id': UID, 'created_at': iso(d), 'published_at': iso(d) if pub else None,
            'is_favorite': False, 'feedback': None, 'pipeline_version': 'zh13', 'format': 'post', 'group_id': None,
            'content': 'Текст ' + str(i), 'check_result': {'zh13': {'slot': slot, 'tema': tema, 'kod': kod, 'primery': [], 'vid': 'post', 'glavnoe': 'Ты опять проверяешь почту в одиннадцать вечера.\n\nИ кажется, что если не ответить сейчас, утром все рухнет.', 'podpis': 'Узнали себя? Напишите в комментариях.', 'nadpis': ''}}}
posts = [] if scen == 'new' else [
    post(1, 6, True, 'Тревога и накручивание', 'r_monolog'),
    post(2, 4, True, 'Работа на износ', 'p_portret'),
    post(3, 2, True, 'Внутренний критик', 'k_spisok'),
]
DB = {
    'onboarding_profiles': [prof],
    'content_plans': [{'user_id': UID, 'plan': plan, 'generated_at': iso(1)}],
    'generated_posts': posts,
    'user_subscription': [{'user_id': UID, 'plan_id': 1, 'status': 'trial', 'period_start': None, 'period_end': None, 'billing_anchor_day': None}],
    'plans': [{'id': 1, 'code': 'free', 'name': 'Пробный', 'fair_use_text_cap': 10, 'is_unlimited': False, 'monthly_energy': 10, 'price_rub': 0}],
    'energy_wallet': [{'user_id': UID, 'balance': 10, 'monthly_allowance': 10, 'next_refill': iso(-20)}],
    'text_usage_counter': [{'user_id': UID, 'period': '2026-12', 'count': len(posts)}],
}
USER = {'id': UID, 'aud': 'authenticated', 'role': 'authenticated', 'email': EMAIL, 'email_confirmed_at': iso(20),
        'confirmed_at': iso(20), 'created_at': iso(20), 'app_metadata': {'provider': 'email'}, 'user_metadata': {'name': 'Ольга'}}
LOG = open(sys.argv[3] if len(sys.argv) > 3 else 'stub.log', 'a')

def jpath(row, expr):
    # col->a->>b
    parts = re.split(r'(->>|->)', expr)
    v = row.get(parts[0].strip())
    i = 1
    while i < len(parts):
        op, key = parts[i], parts[i + 1].strip()
        v = v.get(key) if isinstance(v, dict) else None
        if op == '->>' and v is not None and not isinstance(v, str): v = json.dumps(v, ensure_ascii=False)
        i += 2
    return v

def split_top(s):
    out, depth, cur = [], 0, ''
    for ch in s:
        if ch == '(': depth += 1
        if ch == ')': depth -= 1
        if ch == ',' and depth == 0: out.append(cur); cur = ''
        else: cur += ch
    if cur: out.append(cur)
    return out

def project(row, sel):
    if not sel or sel.strip() == '*': return dict(row)
    o = {}
    for f in split_top(sel):
        f = f.strip()
        if '(' in f: continue
        if f == '*': o.update(row); continue
        alias, expr = (f.split(':', 1) if ':' in f and not f.startswith('->') else (None, f))
        if '->' in expr:
            o[alias or re.split(r'->>?', expr)[-1]] = jpath(row, expr)
        else:
            o[alias or expr] = row.get(expr)
    return o

def match(row, k, v):
    if v.startswith('eq.'): return str(row.get(k)) == unquote(v[3:]) or (row.get(k) is True and v[3:] == 'true')
    if v.startswith('neq.'): return str(row.get(k)) != v[4:]
    if v.startswith('is.'): return (row.get(k) is None) == (v[3:] == 'null')
    if v.startswith('in.'): return str(row.get(k)) in [x.strip('"') for x in v[4:-1].split(',')]
    if v.startswith('not.like.'): return not str(row.get(k) or '').startswith(v[9:].rstrip('*%'))
    return True

class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def send(self, code, body, extra=None):
        b = json.dumps(body, ensure_ascii=False).encode() if body is not None else b''
        self.send_response(code)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        for k, v in (extra or {}).items(): self.send_header(k, v)
        self.cors()
        self.send_header('Content-Length', str(len(b)))
        self.end_headers()
        if self.command != 'HEAD': self.wfile.write(b)
    def cors(self):
        self.send_header('Access-Control-Allow-Origin', self.headers.get('Origin') or '*')
        self.send_header('Access-Control-Allow-Credentials', 'true')
        self.send_header('Access-Control-Allow-Headers', self.headers.get('Access-Control-Request-Headers') or '*')
        self.send_header('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,HEAD,OPTIONS')
        self.send_header('Access-Control-Expose-Headers', 'Content-Range')
    def do_OPTIONS(self):
        self.send_response(204); self.cors(); self.send_header('Content-Length', '0'); self.end_headers()
    def body(self):
        n = int(self.headers.get('Content-Length') or 0)
        return json.loads(self.rfile.read(n) or 'null') if n else None
    def handle_any(self):
        u = urlparse(self.path)
        LOG.write(f'{self.command} {u.path}?{u.query[:200]}\n'); LOG.flush()
        if u.path.startswith('/auth/v1/user'): return self.send(200, USER)
        if u.path.startswith('/auth/v1/'): return self.send(200, {})
        if u.path.startswith('/storage/'): return self.send(404, {'error': 'not_found'})
        if u.path.startswith('/rest/v1/rpc/reserve_text_usage'): return self.send(200, {'ok': True, 'used': 3, 'id': 'r1'})
        if u.path.startswith('/rest/v1/rpc/'): return self.send(200, None if self.command != 'POST' else 0)
        if not u.path.startswith('/rest/v1/'): return self.send(404, {})
        t = u.path[len('/rest/v1/'):]
        rows = DB.setdefault(t, [])
        q = parse_qsl(u.query, keep_blank_values=True)
        sel = dict(q).get('select')
        filt = [(k, v) for k, v in q if k not in ('select', 'order', 'limit', 'offset', 'on_conflict', 'columns')]
        hit = [r for r in rows if all(match(r, k, v) for k, v in filt)]
        accept = self.headers.get('Accept', '')
        prefer = self.headers.get('Prefer', '')
        if self.command in ('POST', 'PATCH'):
            b = self.body()
            items = b if isinstance(b, list) else [b]
            if self.command == 'PATCH':
                for r in hit: r.update(items[0] or {})
                out = hit
            else:
                out = []
                for it in items:
                    ex = [r for r in rows if r.get('user_id') == it.get('user_id')] if 'resolution=merge' in prefer and t in ('content_plans', 'onboarding_profiles') else []
                    if ex: ex[0].update(it); out.append(ex[0])
                    else: rows.append(dict(it)); out.append(it)
            res = [project(r, sel) for r in out]
            if 'vnd.pgrst.object' in accept: return self.send(200, res[0] if res else None)
            return self.send(201 if self.command == 'POST' else 200, res if 'return=representation' in prefer or sel else None)
        if self.command == 'DELETE':
            for r in hit: rows.remove(r)
            return self.send(204, None)
        lim = dict(q).get('limit')
        order = dict(q).get('order')
        if order:
            col, *rest = order.split('.')
            hit = sorted(hit, key=lambda r: str(r.get(col) or ''), reverse='desc' in rest)
        if lim: hit = hit[:int(lim)]
        res = [project(r, sel) for r in hit]
        hdr = {'Content-Range': f'0-{max(len(res)-1,0)}/{len(res)}'}
        if 'vnd.pgrst.object' in accept:
            if len(res) != 1: return self.send(406, {'code': 'PGRST116', 'details': f'The result contains {len(res)} rows', 'message': 'JSON object requested, multiple (or no) rows returned'})
            return self.send(200, res[0], hdr)
        return self.send(200, res, hdr)
    do_GET = do_POST = do_PATCH = do_DELETE = do_HEAD = handle_any

ThreadingHTTPServer(('127.0.0.1', 54399), H).serve_forever()
