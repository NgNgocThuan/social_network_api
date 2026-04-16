import { useState } from 'react'
import type { Comment } from '../../services/types'
import Avatar from '../../components/ui/Avatar'
import { useAuth } from '../../context/AuthContext'

interface CommentItemProps {
  comment: Comment
  onReply: (parentId: number, content: string) => void
  onEdit: (commentId: number, content: string) => void
  onDelete: (commentId: number) => void
}

function timeAgo(dateStr: string) {
  const now = Date.now()
  const then = new Date(dateStr).getTime()
  const diff = Math.floor((now - then) / 1000)
  if (diff < 60) return `${diff}s`
  if (diff < 3600) return `${Math.floor(diff / 60)}p`
  if (diff < 86400) return `${Math.floor(diff / 3600)}h`
  return `${Math.floor(diff / 86400)}d`
}

export default function CommentItem({ comment, onReply, onEdit, onDelete }: CommentItemProps) {
  const { user } = useAuth()
  const [showReply, setShowReply] = useState(false)
  const [replyContent, setReplyContent] = useState('')
  const [editing, setEditing] = useState(false)
  const [editContent, setEditContent] = useState(comment.content)

  const isOwner = user?.id === comment.author?.id

  const handleReply = () => {
    if (replyContent.trim()) {
      onReply(comment.id, replyContent)
      setReplyContent('')
      setShowReply(false)
    }
  }

  const handleEdit = () => {
    if (!editContent.trim()) return
    onEdit(comment.id, editContent)
    setEditing(false)
  }

  return (
    <div className="space-y-2">
      <div className="flex gap-3">
        {comment.author && (
          <Avatar username={comment.author.username} avatarUrl={comment.author.avatar_url} size="sm" />
        )}

        <div className="flex-1 min-w-0">
          <div className="bg-gray-100 dark:bg-dark-bg rounded-xl px-3 py-2">
            <div className="text-xs font-semibold text-gray-700 dark:text-dark-text">{comment.author?.username || 'Unknown'}</div>

            {editing ? (
              <div className="space-y-2 mt-1">
                <textarea
                  value={editContent}
                  onChange={e => setEditContent(e.target.value)}
                  className="w-full border border-gray-200 dark:border-dark-border rounded-lg p-2 text-sm resize-none focus:ring-2 focus:ring-blue-500 outline-none bg-white dark:bg-dark-card text-gray-900 dark:text-dark-text"
                  rows={2}
                />
                <div className="flex gap-2">
                  <button onClick={handleEdit} className="text-xs bg-blue-500 text-white px-3 py-1 rounded-lg hover:bg-blue-600">
                    Lưu
                  </button>
                  <button onClick={() => setEditing(false)} className="text-xs bg-gray-200 dark:bg-dark-border px-3 py-1 rounded-lg">
                    Hủy
                  </button>
                </div>
              </div>
            ) : (
              <p className="text-sm text-gray-800 dark:text-dark-text">{comment.content}</p>
            )}
          </div>

          <div className="flex items-center gap-3 mt-1 ml-1 flex-wrap">
            <span className="text-xs text-gray-400">{timeAgo(comment.created_at)}</span>

            <button onClick={() => setShowReply(!showReply)} className="text-xs text-blue-500 hover:underline">
              Trả lời
            </button>

            {isOwner && !editing && (
              <>
                <button onClick={() => setEditing(true)} className="text-xs text-gray-500 hover:underline">
                  Sửa
                </button>
                <button onClick={() => onDelete(comment.id)} className="text-xs text-red-500 hover:underline">
                  Xóa
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {showReply && (
        <div className="ml-10 space-y-2">
          <textarea
            value={replyContent}
            onChange={e => setReplyContent(e.target.value)}
            placeholder="Viết phản hồi..."
            className="w-full border border-gray-200 dark:border-dark-border rounded-lg p-2 text-sm resize-none focus:ring-2 focus:ring-blue-500 outline-none bg-white dark:bg-dark-card text-gray-900 dark:text-dark-text"
            rows={2}
          />
          <div className="flex gap-2">
            <button onClick={handleReply} className="text-xs bg-blue-500 text-white px-3 py-1 rounded-lg hover:bg-blue-600">
              Gửi
            </button>
            <button onClick={() => setShowReply(false)} className="text-xs bg-gray-100 dark:bg-dark-border text-gray-500 px-3 py-1 rounded-lg hover:bg-gray-200">
              Hủy
            </button>
          </div>
        </div>
      )}
    </div>
  )
}