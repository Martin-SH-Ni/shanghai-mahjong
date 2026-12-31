// 生成预览用的 IIFE 包装版页面脚本（浏览器 classic script 顶层声明会撞名 BASE_W）
const fs = require('fs');
const path = require('path');
const mp = path.resolve(__dirname, '..', 'miniprogram');
const src = fs.readFileSync(path.join(mp, 'pages/index/index.js'), 'utf8');
const out = '(function(){\n' + src + '\n})();\n';
fs.writeFileSync(path.join(mp, 'preview_index.js'), out);
console.log('preview_index.js generated', out.length);
