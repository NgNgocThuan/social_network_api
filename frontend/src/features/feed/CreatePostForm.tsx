import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { postsApi } from '../../services/posts'
import TopicSelector from '../../components/ui/TopicSelector'
import { useToast } from '../../context/ToastContext'

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}

export default function CreatePostForm() {
  const [content, setContent] = useState('')
  const [imageUrl, setImageUrl] = useState('')
  const [selectedTopics, setSelectedTopics] = useState<number[]>([])
  const queryClient = useQueryClient()
  const { showToast } = useToast()

  const createMutation = useMutation({
    mutationFn: () => postsApi.createPost(content, selectedTopics, imageUrl || undefined),
    onSuccess: () => {
      setContent('')
      setImageUrl('')
      setSelectedTopics([])
      queryClient.invalidateQueries({ queryKey: ['feed'] })
      queryClient.invalidateQueries({ queryKey: ['user-posts'] })
      showToast('Bài viết đã được đăng!', 'success')
    },
    onError: () => {
      showToast('Đăng bài thất bại. Vui lòng thử lại.', 'error')
    },
  })

  return (
    <div className="bg-white dark:bg-dark-card rounded-xl border border-gray-200 dark:border-dark-border p-4 space-y-3">
      <textarea
        value={content}
        onChange={e => setContent(e.target.value)}
        placeholder="Bạn đang nghĩ gì?"
        className="w-full resize-none border border-gray-200 dark:border-dark-border rounded-lg p-3 text-gray-900 dark:text-dark-text placeholder-gray-400 dark:placeholder-gray-500 bg-white dark:bg-dark-bg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none min-h-24"
        maxLength={5000}
      />

      <input
        type="url"
        value={imageUrl}
        onChange={e => setImageUrl(e.target.value)}
        placeholder="URL ảnh bài viết (không bắt buộc)"
        className="w-full border border-gray-200 dark:border-dark-border rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none bg-white dark:bg-dark-bg text-gray-900 dark:text-dark-text"
      />

      <input
        type="file"
        accept="image/*"
        onChange={async e => {
          const file = e.target.files?.[0]
          if (!file) return
          const dataUrl = await fileToDataUrl(file)
          setImageUrl(dataUrl)
        }}
        className="w-full border border-gray-200 dark:border-dark-border rounded-lg px-3 py-2 text-sm bg-white dark:bg-dark-bg"
      />

      {imageUrl && (
        <img
          src={imageUrl}
          alt="preview"
          className="w-full max-h-96 rounded-xl object-cover border border-gray-200 dark:border-dark-border"
        />
      )}

      <TopicSelector selected={selectedTopics} onChange={setSelectedTopics} />

      <div className="flex items-center justify-between">
        <span className="text-xs text-gray-400 dark:text-dark-muted">{content.length}/5000</span>
        <button
          onClick={() => createMutation.mutate()}
          disabled={!content.trim() || createMutation.isPending}
          className="bg-blue-500 text-white px-5 py-2 rounded-lg text-sm font-medium hover:bg-blue-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {createMutation.isPending ? 'Đang đăng...' : 'Đăng'}
        </button>
      </div>
    </div>
  )
}