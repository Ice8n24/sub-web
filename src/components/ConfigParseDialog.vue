<template>
  <el-dialog
    v-model="localVisible"
    :show-close="false"
    :close-on-click-modal="!loading"
    :close-on-press-escape="!loading"
    width="700px"
  >
    <template #header>
      从配置中解析链接
    </template>

    <el-form label-position="left">
      <el-form-item prop="configContent">
        <el-input
          v-model="localConfigContent"
          :disabled="loading"
          type="textarea"
          :autosize="{ minRows: 12, maxRows: 24 }"
          placeholder="请粘贴 Clash YAML 配置文件内容（自动提取 proxies 节点为订阅链接并回填）"
        />
      </el-form-item>
    </el-form>

    <template #footer>
      <div class="dialog-footer">
        <el-button @click="handleCancel" :disabled="loading">取 消</el-button>
        <el-button
          type="primary"
          @click="handleConfirm"
          :loading="loading"
          :disabled="loading || localConfigContent.trim().length === 0"
        >
          确 定
        </el-button>
      </div>
    </template>
  </el-dialog>
</template>

<script>
export default {
  name: 'ConfigParseDialog',
  props: {
    visible: {
      type: Boolean,
      default: false
    },
    configContent: {
      type: String,
      default: ''
    },
    loading: {
      type: Boolean,
      default: false
    }
  },
  emits: ['update:visible', 'cancel', 'confirm'],
  data() {
    return {
      localConfigContent: this.configContent
    }
  },
  computed: {
    localVisible: {
      get() {
        return this.visible
      },
      set(newVal) {
        this.$emit('update:visible', newVal)
      }
    }
  },
  watch: {
    configContent(newVal) {
      this.localConfigContent = newVal
    }
  },
  methods: {
    handleCancel() {
      if (this.loading) return
      this.$emit('cancel')
    },
    handleConfirm() {
      if (this.loading) return
      this.$emit('confirm', this.localConfigContent)
    }
  }
}
</script>
