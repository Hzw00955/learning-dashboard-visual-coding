# -*- coding: utf-8 -*-
"""把 01_输入素材/data/students_scores.csv 内嵌为 02_参考成品/data/students_scores.js。
参考成品因此可单独用 `python -m http.server 4173 -d 02_参考成品` 运行。
生成文件与 CSV 字节不同（JS 字符串包装），两处数据同源。
"""
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, 'students_scores.csv')
DST = os.path.normpath(os.path.join(HERE, '..', '..', '02_参考成品', 'data', 'students_scores.js'))
text = open(SRC, encoding='utf-8').read()
os.makedirs(os.path.dirname(DST), exist_ok=True)
with open(DST, 'w', encoding='utf-8', newline='\n') as f:
    f.write('/* 自动生成：由 01_输入素材/data/build_embed.py 从 students_scores.csv 内嵌，请勿手改 */\n')
    f.write('window.__SCORES_CSV = ' + json.dumps(text, ensure_ascii=False) + ';\n')
print('WROTE', DST, os.path.getsize(DST), 'bytes; csv bytes', len(text.encode('utf-8')))
