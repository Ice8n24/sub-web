import { CONSTANTS } from '@/config/constants'

export class ConfigUploadService {
  /** 上传成功后尝试复制；复制失败时仍返回可恢复的配置链接。 */
  static async uploadConfig($axios, content, copyText, apiUrl = CONSTANTS.CONFIG_UPLOAD_API) {
    const endpoint = typeof apiUrl === 'string' ? apiUrl.trim() : ''
    if (!endpoint) {
      throw new Error('未配置远程配置上传地址')
    }

    const { data: result } = await $axios.post(endpoint, { content })
    if (result?.code !== 0 || typeof result.data?.url !== 'string' || !result.data.url) {
      throw new Error(result?.msg || '远程配置上传失败')
    }

    const url = result.data.url
    let copied = false
    try {
      copied = await copyText(url) === true
    } catch {
      // 复制失败不改变上传结果，调用方仍可展示链接供手动复制。
    }
    return { url, copied }
  }
}
