/**
 * 探测当前部署环境是否启用了 Worker 内置短链与配置暂存能力
 */
export class CapabilityService {
  static async detect(fetchFn = fetch) {
    try {
      const response = await fetchFn('/api/capabilities', {
        method: 'GET',
        headers: { Accept: 'application/json' }
      })
      if (!response?.ok) return null
      const contentType = response.headers?.get?.('content-type') || ''
      if (contentType && !contentType.includes('application/json')) return null
      const data = await response.json()
      if (!data || data.worker !== true) return null
      return data
    } catch {
      return null
    }
  }
}
