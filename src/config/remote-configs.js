const ACL4SSR_BASE_URL = 'https://raw.githubusercontent.com/ACL4SSR/ACL4SSR/master/Clash/config/'

// 远程配置选项
export const REMOTE_CONFIGS = [
  {
    label: 'ACL4SSR',
    options: [
      { label: 'ACL4SSR_Online 默认版', value: `${ACL4SSR_BASE_URL}ACL4SSR_Online.ini` },
      { label: 'ACL4SSR_Online_AdblockPlus 更多去广告', value: `${ACL4SSR_BASE_URL}ACL4SSR_Online_AdblockPlus.ini` },
      { label: 'ACL4SSR_Online_NoAuto 无自动测速', value: `${ACL4SSR_BASE_URL}ACL4SSR_Online_NoAuto.ini` },
      { label: 'ACL4SSR_Online_NoReject 无广告拦截', value: `${ACL4SSR_BASE_URL}ACL4SSR_Online_NoReject.ini` },
      { label: 'ACL4SSR_Online_MultiCountry 多国分组', value: `${ACL4SSR_BASE_URL}ACL4SSR_Online_MultiCountry.ini` },
      { label: 'ACL4SSR_Online_Mini 精简版', value: `${ACL4SSR_BASE_URL}ACL4SSR_Online_Mini.ini` },
      { label: 'ACL4SSR_Online_Mini_AdblockPlus 精简版(更多去广告)', value: `${ACL4SSR_BASE_URL}ACL4SSR_Online_Mini_AdblockPlus.ini` },
      { label: 'ACL4SSR_Online_Mini_Ai 精简版(AI分组)', value: `${ACL4SSR_BASE_URL}ACL4SSR_Online_Mini_Ai.ini` },
      { label: 'ACL4SSR_Online_Mini_NoAuto 精简版(无自动测速)', value: `${ACL4SSR_BASE_URL}ACL4SSR_Online_Mini_NoAuto.ini` },
      { label: 'ACL4SSR_Online_Mini_Fallback 精简版(故障转移)', value: `${ACL4SSR_BASE_URL}ACL4SSR_Online_Mini_Fallback.ini` },
      { label: 'ACL4SSR_Online_Mini_MultiMode 精简版(多模式)', value: `${ACL4SSR_BASE_URL}ACL4SSR_Online_Mini_MultiMode.ini` },
      { label: 'ACL4SSR_Online_Mini_MultiCountry 精简版(多国分组)', value: `${ACL4SSR_BASE_URL}ACL4SSR_Online_Mini_MultiCountry.ini` },
      { label: 'ACL4SSR_Online_Full 全分组', value: `${ACL4SSR_BASE_URL}ACL4SSR_Online_Full.ini` },
      { label: 'ACL4SSR_Online_Full_AdblockPlus 全分组(更多去广告)', value: `${ACL4SSR_BASE_URL}ACL4SSR_Online_Full_AdblockPlus.ini` },
      { label: 'ACL4SSR_Online_Full_NoAuto 全分组(无自动测速)', value: `${ACL4SSR_BASE_URL}ACL4SSR_Online_Full_NoAuto.ini` },
      { label: 'ACL4SSR_Online_Full_MultiMode 全分组(多模式)', value: `${ACL4SSR_BASE_URL}ACL4SSR_Online_Full_MultiMode.ini` },
      { label: 'ACL4SSR_Online_Full_Netflix 全分组(Netflix)', value: `${ACL4SSR_BASE_URL}ACL4SSR_Online_Full_Netflix.ini` },
      { label: 'ACL4SSR_Online_Full_Google 全分组(Google)', value: `${ACL4SSR_BASE_URL}ACL4SSR_Online_Full_Google.ini` }
    ]
  },
  {
    label: "universal",
    options: [
      {
        label: "No-Urltest",
        value: "https://cdn.jsdelivr.net/gh/SleepyHeeead/subconverter-config@master/remote-config/universal/no-urltest.ini"
      },
      {
        label: "Urltest",
        value: "https://cdn.jsdelivr.net/gh/SleepyHeeead/subconverter-config@master/remote-config/universal/urltest.ini"
      }
    ]
  },
  {
    label: "customized",
    options: [
      { label: "Maying", value: "https://cdn.jsdelivr.net/gh/SleepyHeeead/subconverter-config@master/remote-config/customized/maying.ini" },
      { label: "Ytoo", value: "https://cdn.jsdelivr.net/gh/SleepyHeeead/subconverter-config@master/remote-config/customized/ytoo.ini" },
      { label: "FlowerCloud", value: "https://cdn.jsdelivr.net/gh/SleepyHeeead/subconverter-config@master/remote-config/customized/flowercloud.ini" },
      { label: "Nexitally", value: "https://cdn.jsdelivr.net/gh/SleepyHeeead/subconverter-config@master/remote-config/customized/nexitally.ini" },
      { label: "SoCloud", value: "https://cdn.jsdelivr.net/gh/SleepyHeeead/subconverter-config@master/remote-config/customized/socloud.ini" },
      { label: "ARK", value: "https://cdn.jsdelivr.net/gh/SleepyHeeead/subconverter-config@master/remote-config/customized/ark.ini" },
      { label: "ssrCloud", value: "https://cdn.jsdelivr.net/gh/SleepyHeeead/subconverter-config@master/remote-config/customized/ssrcloud.ini" }
    ]
  },
  {
    label: "Special",
    options: [
      { label: "NeteaseUnblock(仅规则，No-Urltest)", value: "https://cdn.jsdelivr.net/gh/SleepyHeeead/subconverter-config@master/remote-config/special/netease.ini" },
      { label: "Basic(仅GEOIP CN + Final)", value: "https://cdn.jsdelivr.net/gh/SleepyHeeead/subconverter-config@master/remote-config/special/basic.ini" }
    ]
  }
];
