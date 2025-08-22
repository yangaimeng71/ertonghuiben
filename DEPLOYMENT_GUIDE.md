# 🚀 Vercel部署指南 - 解决代理连接失败

## ❌ 问题分析

"Failed to fetch" 错误通常表示以下情况之一：

1. **Vercel项目中缺少 `/api/proxy.js` 文件**（最常见）
2. **API函数部署失败或未正确配置**
3. **CORS配置问题**
4. **环境变量未设置**

## 🔧 解决步骤

### 步骤 1: 检查Vercel项目结构

确保您的Vercel项目根目录包含以下文件：

```
your-vercel-project/
├── api/
│   └── proxy.js          # ← 这个文件很关键！
├── index.html
├── README.md
└── 其他文件...
```

### 步骤 2: 添加代理函数

如果缺少 `api/proxy.js` 文件，请创建该文件并复制以下内容：

**文件路径**: `/api/proxy.js`

```javascript
// Vercel无服务器函数 - 图片生成API代理
export default async function handler(req, res) {
    // 设置CORS头
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS, GET');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    
    // 处理预检请求
    if (req.method === 'OPTIONS') {
        res.status(200).end();
        return;
    }
    
    // 健康检查
    if (req.method === 'GET') {
        res.status(200).json({ 
            status: 'ok', 
            message: 'Doubao Image Generation Proxy API'
        });
        return;
    }
    
    if (req.method !== 'POST') {
        res.status(405).json({ error: 'Method not allowed' });
        return;
    }
    
    try {
        // 获取API密钥
        const apiKey = process.env.DOUBAO_API_KEY || 
                      req.headers.authorization?.replace('Bearer ', '');
        
        if (!apiKey) {
            res.status(401).json({ error: 'API key is required' });
            return;
        }
        
        // 转发到Doubao API
        const response = await fetch('https://ark.cn-beijing.volces.com/api/v3/images/generations', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey}`
            },
            body: JSON.stringify(req.body)
        });
        
        if (!response.ok) {
            const errorText = await response.text();
            res.status(response.status).json({ 
                error: `Doubao API error: ${errorText}` 
            });
            return;
        }
        
        const data = await response.json();
        res.status(200).json(data);
        
    } catch (error) {
        res.status(500).json({ 
            error: 'Internal server error',
            message: error.message 
        });
    }
}
```

### 步骤 3: 配置环境变量

在Vercel控制台中设置环境变量：

1. 访问 https://vercel.com/dashboard
2. 找到您的项目 `strory-book`
3. 进入 **Settings** → **Environment Variables**
4. 添加变量：
   - **Name**: `DOUBAO_API_KEY`
   - **Value**: `893b9f2c-3b3c-4943-a482-5ab6dde65007`
   - **Environment**: 选择 `Production`, `Preview`, `Development`

### 步骤 4: 重新部署

完成上述配置后，重新部署项目：

1. **如果使用Git集成**：
   ```bash
   git add .
   git commit -m "Add API proxy function"
   git push
   ```

2. **如果使用Vercel CLI**：
   ```bash
   vercel --prod
   ```

3. **或者在Vercel控制台手动触发部署**

### 步骤 5: 验证部署

部署完成后，使用以下方法验证：

1. **访问代理端点**：
   ```
   https://strory-book.vercel.app/api/proxy
   ```
   应该返回：`{"status":"ok","message":"Doubao Image Generation Proxy API"}`

2. **使用故障诊断工具**：
   打开项目中的 `proxy_troubleshoot.html` 运行完整诊断

## 🔍 常见问题排查

### 问题 1: 仍然显示 "Failed to fetch"

**检查清单**:
- [ ] `/api/proxy.js` 文件是否存在且位置正确
- [ ] Vercel部署是否成功完成
- [ ] 环境变量 `DOUBAO_API_KEY` 是否设置正确
- [ ] 浏览器网络面板是否显示404错误

### 问题 2: API返回401错误

**可能原因**:
- API密钥无效或过期
- 环境变量设置错误

**解决方案**:
- 检查API密钥的有效性
- 确认环境变量名称拼写正确

### 问题 3: 部署成功但功能不工作

**检查步骤**:
1. 访问 `https://strory-book.vercel.app/api/proxy`
2. 查看Vercel函数日志
3. 使用浏览器开发者工具检查网络请求

## 📱 快速测试命令

使用curl命令测试API：

```bash
# 测试代理端点健康状态
curl https://strory-book.vercel.app/api/proxy

# 测试图片生成（需要替换YOUR_API_KEY）
curl -X POST https://strory-book.vercel.app/api/proxy \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -d '{
    "model": "doubao-seedream-3-0-t2i-250415",
    "prompt": "test image",
    "size": "512x512"
  }'
```

## 🆘 仍需帮助？

如果按照上述步骤仍然无法解决问题，请：

1. 运行 `proxy_troubleshoot.html` 获取详细诊断报告
2. 检查Vercel控制台的函数日志
3. 提供具体的错误信息和控制台日志

## 📋 部署检查清单

完成部署前，请确认：

- [ ] `/api/proxy.js` 文件已创建并包含正确代码
- [ ] 环境变量 `DOUBAO_API_KEY` 已在Vercel控制台设置
- [ ] 项目已重新部署
- [ ] 代理端点 `/api/proxy` 可正常访问
- [ ] 使用测试工具验证功能正常

---

**重要提示**: Vercel无服务器函数的部署可能需要几分钟时间生效，请耐心等待部署完成后再进行测试。