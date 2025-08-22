// Vercel无服务器函数 - 图片生成API代理
// 文件路径: /api/proxy.js

export default async function handler(req, res) {
    // 设置CORS头，允许跨域访问
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS, GET');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.setHeader('Access-Control-Max-Age', '86400'); // 24小时缓存
    
    // 处理预检请求 (OPTIONS)
    if (req.method === 'OPTIONS') {
        res.status(200).end();
        return;
    }
    
    // 处理GET请求 (健康检查)
    if (req.method === 'GET') {
        res.status(200).json({ 
            status: 'ok', 
            message: 'Doubao Image Generation Proxy API',
            timestamp: new Date().toISOString()
        });
        return;
    }
    
    // 只允许POST请求用于图片生成
    if (req.method !== 'POST') {
        res.status(405).json({ 
            error: 'Method not allowed',
            allowed: ['GET', 'POST', 'OPTIONS']
        });
        return;
    }
    
    try {
        // 获取API密钥 (优先使用环境变量，然后是请求头)
        const apiKey = process.env.DOUBAO_API_KEY || 
                      req.headers.authorization?.replace('Bearer ', '') ||
                      req.headers['x-api-key'];
        
        if (!apiKey) {
            res.status(401).json({ 
                error: 'API key is required',
                message: 'Please provide API key in Authorization header or set DOUBAO_API_KEY environment variable'
            });
            return;
        }
        
        // 验证请求体
        if (!req.body || typeof req.body !== 'object') {
            res.status(400).json({ 
                error: 'Invalid request body',
                message: 'Request body must be a valid JSON object'
            });
            return;
        }
        
        // 记录请求信息 (生产环境可以移除)
        console.log('Proxy request:', {
            method: req.method,
            hasApiKey: !!apiKey,
            bodyKeys: Object.keys(req.body || {}),
            timestamp: new Date().toISOString()
        });
        
        // 转发请求到Doubao图片生成API
        const doubaoApiUrl = 'https://ark.cn-beijing.volces.com/api/v3/images/generations';
        
        const response = await fetch(doubaoApiUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey}`,
                'User-Agent': 'Vercel-Proxy/1.0'
            },
            body: JSON.stringify(req.body)
        });
        
        // 获取响应数据
        const responseText = await response.text();
        
        // 记录响应信息
        console.log('Doubao API response:', {
            status: response.status,
            statusText: response.statusText,
            hasData: !!responseText,
            dataLength: responseText.length
        });
        
        // 处理API错误
        if (!response.ok) {
            let errorMessage = `Doubao API error (${response.status})`;
            let errorDetails = responseText;
            
            // 尝试解析错误响应
            try {
                const errorData = JSON.parse(responseText);
                if (errorData.error && errorData.error.message) {
                    errorMessage = errorData.error.message;
                    errorDetails = errorData;
                }
            } catch (e) {
                // 如果不是JSON格式，使用原始文本
                errorDetails = responseText.substring(0, 500); // 限制错误信息长度
            }
            
            res.status(response.status).json({ 
                error: errorMessage,
                details: errorDetails,
                status: response.status,
                timestamp: new Date().toISOString()
            });
            return;
        }
        
        // 解析成功响应
        let responseData;
        try {
            responseData = JSON.parse(responseText);
        } catch (parseError) {
            console.error('Failed to parse Doubao API response:', parseError);
            res.status(502).json({ 
                error: 'Invalid response from Doubao API',
                message: 'Response is not valid JSON',
                rawResponse: responseText.substring(0, 200)
            });
            return;
        }
        
        // 验证响应数据格式
        if (!responseData.data || !Array.isArray(responseData.data)) {
            console.error('Unexpected response format:', responseData);
            res.status(502).json({ 
                error: 'Unexpected response format from Doubao API',
                received: Object.keys(responseData)
            });
            return;
        }
        
        // 返回成功响应
        res.status(200).json({
            ...responseData,
            proxy_info: {
                timestamp: new Date().toISOString(),
                processed_by: 'vercel-proxy'
            }
        });
        
    } catch (error) {
        console.error('Proxy function error:', error);
        
        // 区分不同类型的错误
        let errorResponse = {
            error: 'Internal server error',
            message: error.message,
            timestamp: new Date().toISOString()
        };
        
        if (error.name === 'TypeError' && error.message.includes('fetch')) {
            errorResponse.error = 'Network error';
            errorResponse.message = 'Failed to connect to Doubao API';
            errorResponse.suggestion = 'Please check API endpoint and network connectivity';
        } else if (error.code === 'ECONNREFUSED') {
            errorResponse.error = 'Connection refused';
            errorResponse.message = 'Unable to connect to Doubao API';
        } else if (error.code === 'ETIMEDOUT') {
            errorResponse.error = 'Request timeout';
            errorResponse.message = 'Request to Doubao API timed out';
        }
        
        res.status(500).json(errorResponse);
    }
}