# -*- coding: utf-8 -*-
"""
《暮课》班级学情看板 —— 原创合成教务数据生成器

固定随机种子 SEED=10965，输出：
  students_scores.csv  1080 行有效明细 + 10 行故意非法行（共 1090 行数据行 + 表头）
  3 个班 × 60 名学生 × 6 次考试 × 3 个能力维度（概念理解/逻辑推理/综合应用）+ 知识点标签

不含任何真实学生信息、真实学校或真实考试数据；全部由固定种子脚本合成。
运行： python 01_输入素材/data/gen_data.py
"""
import csv
import io
import os
import random

SEED = 10965
rng = random.Random(SEED)
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'students_scores.csv')

CLASSES = ['高二(1)班', '高二(2)班', '高二(3)班']
EXAMS = {1: '第一次月考', 2: '期中考试', 3: '第二次月考', 4: '第三次月考', 5: '期末考试', 6: '模拟考'}
KP_BY_EXAM = {
    1: ['函数与导数', '三角函数', '数列'],
    2: ['函数与导数', '三角函数', '数列'],
    3: ['立体几何', '解析几何', '概率统计'],
    4: ['立体几何', '解析几何', '概率统计'],
    5: ['函数与导数', '立体几何', '概率统计'],
    6: ['三角函数', '解析几何', '数列'],
}
HEADER = ['student_id', 'name', 'class_name', 'gender', 'exam_seq', 'exam_name',
          'knowledge_point', 'score', 'concept', 'logic', 'apply', 'absent']


def clamp(x, lo, hi):
    return max(lo, min(hi, x))


surnames = list('王李张刘陈杨黄赵吴周徐孙马朱胡郭何高林罗郑梁谢宋唐许韩冯邓曹彭曾肖田董袁潘于蒋蔡余杜叶程苏魏吕丁任沈姚卢')
givens = ['梓涵', '子轩', '一诺', '浩然', '欣怡', '雨桐', '思远', '梦琪', '嘉怡', '俊杰',
          '诗涵', '宇航', '若曦', '晨曦', '明轩', '佳宁', '雅琪', '文博', '可欣', '天佑',
          '语嫣', '博文', '静怡', '泽宇', '心怡', '家豪', '晓彤', '子涵', '致远', '婉清',
          '睿泽', '芷若', '铭轩', '梦瑶', '景行', '清越', '云舒', '星辰', '书瑶', '亦辰',
          '沐阳', '安然', '嘉树', '知夏', '行舟', '映雪', '望舒', '南乔', '北柠', '听澜',
          '观棋', '临风', '遇安', '念慈', '思齐', '以宁', '嘉言', '懿行', '景明', '春和']

# ---------- 学生名册（固定遗传顺序） ----------
students = []  # dict(id, name, class_name, gender, base dims, growth)
for ci, cname in enumerate(CLASSES):
    for si in range(1, 61):
        sid = f'G{ci + 1}-{si:02d}'
        name = rng.choice(surnames) + rng.choice(givens)
        gender = rng.choice(['男', '女'])
        students.append(dict(id=sid, name=name, class_name=cname, gender=gender))

by_id = {s['id']: s for s in students}
# 指定边界样本：重名、超长姓名
by_id['G1-07']['name'] = '王梓涵'
by_id['G1-23']['name'] = '王梓涵'
by_id['G2-05']['name'] = '李思远'
by_id['G3-11']['name'] = '李思远'
by_id['G3-58']['name'] = '阿卜杜热合曼·买买提艾力·努尔兰别克'

# ---------- 每名学生的基础能力与成长斜率 ----------
for s in students:
    b = clamp(rng.gauss(74, 11), 40, 96)
    growth = clamp(rng.gauss(2.3, 1.0), 0.2, 5.0)
    s['base'] = (clamp(b + rng.gauss(0, 4), 10, 96),
                 clamp(b + rng.gauss(0, 4), 10, 96),
                 clamp(b + rng.gauss(0, 5), 10, 96))
    s['growth'] = growth

# ---------- 缺考名单：每次考试每班 2 人；G2-60 六次全缺 ----------
absent_map = set()
for seq in range(1, 7):
    for ci, cname in enumerate(CLASSES):
        cls_ids = [s['id'] for s in students if s['class_name'] == cname]
        if ci == 1:
            pool = [i for i in cls_ids if i != 'G2-60']
            if seq == 1:
                pool = [i for i in pool if i not in ('G1-01', 'G1-02')]
            pick = [rng.choice(pool), 'G2-60']
        else:
            pool = cls_ids
            if seq == 1:
                pool = [i for i in pool if i not in ('G1-01', 'G1-02')]
            pick = rng.sample(pool, 2)
        for pid in pick:
            absent_map.add((pid, seq))

valid_rows = []
for s in students:
    for seq in range(1, 7):
        kp = rng.choice(KP_BY_EXAM[seq])
        absent = (s['id'], seq) in absent_map
        if absent:
            valid_rows.append([s['id'], s['name'], s['class_name'], s['gender'], seq,
                               EXAMS[seq], kp, '', '', '', '', '1'])
            continue
        b = s['base']
        g = s['growth']
        c = clamp(round(b[0] + g * (seq - 1) + rng.gauss(0, 4.5)), 0, 100)
        l = clamp(round(b[1] + g * (seq - 1) + rng.gauss(0, 4.5)), 0, 100)
        a = clamp(round(b[2] + g * (seq - 1) + rng.gauss(0, 4.5)), 0, 100)
        score = clamp(round((c * 0.38 + l * 0.34 + a * 0.28) / 100 * 150 + rng.gauss(0, 3.2)), 0, 150)
        # 边界样本：满分 / 零分
        if s['id'] == 'G1-01' and seq == 1:
            c = l = a = 100
            score = 150
        if s['id'] == 'G1-02' and seq == 1:
            c = l = a = 0
            score = 0
        valid_rows.append([s['id'], s['name'], s['class_name'], s['gender'], seq,
                           EXAMS[seq], kp, score, c, l, a, '0'])

assert len(valid_rows) == 1080, len(valid_rows)
assert sum(1 for r in valid_rows if r[11] == '1') == 36


def mk_invalid(kind):
    base = ['G1-03', '王梓涵', '高二(1)班', '男', 2, '期中考试', '函数与导数', 100, 85, 85, 85, '0']
    r = list(base)
    if kind == 1:
        r[0], r[1], r[8], r[9], r[10], r[7] = 'G1-03', '赵一鸣', 90, 90, 90, 180
    elif kind == 2:
        r[0], r[1], r[4], r[5], r[6], r[7] = 'G1-04', '钱思琪', 1, '第一次月考', '函数与导数', -5
    elif kind == 3:
        r[0], r[1], r[3], r[4], r[5], r[6] = 'G1-05', '孙嘉木', '未知', 3, '第二次月考', '立体几何'
    elif kind == 4:
        r[0], r[1], r[2], r[4], r[5], r[6] = 'G1-06', '周雨桐', '高二(9)班', 4, '第三次月考', '解析几何'
    elif kind == 5:
        r[0], r[1], r[4], r[5], r[6] = 'G1-08', '吴梦瑶', 9, '加试', '数列'
    elif kind == 6:
        r[0], r[1], r[4], r[5], r[6], r[8] = 'G1-09', '郑亦辰', 2, '期中考试', '函数与导数', 120
    elif kind == 7:
        r[0], r[1] = '', '测试空学号'
    elif kind == 8:
        r[0], r[1], r[4], r[5], r[6], r[7], r[8], r[9], r[10], r[11] = 'G1-10', '冯安澜', 2, '期中考试', '三角函数', '', '', '', '', '2'
    elif kind == 9:
        r[0], r[1], r[4], r[5], r[6], r[7], r[8], r[9], r[10] = 'G1-11', '陈知夏', 5, '期末考试', '立体几何', 'abc', 70, 70, 70
    elif kind == 10:
        r[0], r[1], r[4], r[5], r[6], r[7], r[8], r[9], r[10], r[11] = 'G1-12', '褚清越', 6, '模拟考', '三角函数', 88, 80, 80, 80, '1'
    return r


invalid_rows = [mk_invalid(k) for k in range(1, 11)]
insert_after = [57, 189, 310, 444, 521, 660, 742, 880, 1001, 1070]
inv_iter = iter(invalid_rows)
final_rows = []
for i, row in enumerate(valid_rows):
    final_rows.append(row)
    if i in insert_after:
        final_rows.append(next(inv_iter))


def to_line(fields):
    buf = io.StringIO()
    w = csv.writer(buf, lineterminator='')
    w.writerow(fields)
    return buf.getvalue()


with open(OUT, 'w', encoding='utf-8', newline='') as f:
    f.write(','.join(HEADER) + '\n')
    for row in final_rows:
        f.write(to_line(row) + '\n')

print('WROTE', OUT)
print('valid_rows', len(valid_rows), 'invalid_rows', len(invalid_rows), 'absent', sum(1 for r in valid_rows if r[11] == '1'))
print('data_rows_total', len(final_rows))
