
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

function StoryUpload({ user, onStoryCreated }) {
  const [file, setFile] = useState(null)
  const [caption, setCaption] = useState('')
  const [preview, setPreview] = useState('')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (!file) {
      setPreview('')
      return
    }

    const url = URL.createObjectURL(file)
    setPreview(url)

    return () => URL.revokeObjectURL(url)
  }, [file])

  const handleFileChange = (event) => {
    const selected = event.target.files?.[0]

    setFile(null)
    setMessage('')

    if (!selected) return

    const isImage = selected.type.startsWith('image/')
    const isVideo = selected.type.startsWith('video/')

    if (!isImage && !isVideo) {
      setMessage('Please select an image or video.')
      event.target.value = ''
      return
    }

    if (selected.size > 50 * 1024 * 1024) {
      setMessage('Your story must be 50 MB or smaller.')
      event.target.value = ''
      return
    }

    setFile(selected)
  }

  const handlePublish = async (event) => {
    event.preventDefault()
    setMessage('')

    if (!user) {
      setMessage('Please log in before uploading a story.')
      return
    }

    if (!file) {
      setMessage('Please select a photo or video.')
      return
    }

    setLoading(true)

    let uploadedPath = null
    let storyCreated = false

    try {
      const mediaType = file.type.startsWith('image/')
        ? 'image'
        : 'video'

      const extension =
        file.name.split('.').pop()?.toLowerCase() || 'jpg'

      const filePath =
        `${user.id}/${crypto.randomUUID()}.${extension}`

      const { error: uploadError } = await supabase.storage
        .from('nexora-media')
        .upload(filePath, file, {
          cacheControl: '3600',
          upsert: false,
          contentType: file.type
        })

      if (uploadError) throw uploadError

      uploadedPath = filePath

      const { data: publicData } = supabase.storage
        .from('nexora-media')
        .getPublicUrl(filePath)

      const { error: insertError } = await supabase
        .from('stories')
        .insert({
          user_id: user.id,
          media_type: mediaType,
          media_url: publicData.publicUrl,
          caption: caption.trim()
        })

      if (insertError) throw insertError

      storyCreated = true

      setFile(null)
      setCaption('')

      const input = document.getElementById('nexora-story-file')
      if (input) input.value = ''

      setMessage('Your story has been published!')

      if (onStoryCreated) {
        try {
          await onStoryCreated()
        } catch (refreshError) {
          console.error('Story refresh failed:', refreshError)
        }
      }
    } catch (error) {
      console.error('Story upload error:', error)

      if (uploadedPath && !storyCreated) {
        await supabase.storage
          .from('nexora-media')
          .remove([uploadedPath])
      }

      setMessage(error.message || 'Could not publish your story.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handlePublish} style={styles.container}>
      <h2 style={styles.heading}>Create a Story</h2>

      <p style={styles.description}>
        Share a photo or video with your audience.
        Stories disappear after 24 hours.
      </p>

      <label style={styles.label}>
        Choose a photo or video
      </label>

      <input
        id="nexora-story-file"
        type="file"
        accept="image/*,video/mp4,video/webm,video/quicktime"
        onChange={handleFileChange}
        style={styles.input}
      />

      {preview && (
        <div style={styles.previewContainer}>
          {file.type.startsWith('video/') ? (
            <video
              src={preview}
              controls
              style={styles.preview}
            />
          ) : (
            <img
              src={preview}
              alt="Story preview"
              style={styles.preview}
            />
          )}
        </div>
      )}

      <label style={styles.label}>
        Caption (optional)
      </label>

      <textarea
        value={caption}
        onChange={(event) => setCaption(event.target.value)}
        placeholder="Write something..."
        maxLength={500}
        rows={3}
        style={styles.textarea}
      />

      {message && (
        <p style={{
          color: message.includes('published')
            ? '#35e69a'
            : '#ff7777'
        }}>
          {message}
        </p>
      )}

      <button
        type="submit"
        disabled={loading}
        style={styles.button}
      >
        {loading ? 'Publishing...' : 'Publish Story'}
      </button>
    </form>
  )
}

const styles = {
  container: {
    background: '#101b30',
    border: '1px solid #263b5c',
    borderRadius: '16px',
    padding: '22px',
    color: 'white',
    maxWidth: '500px'
  },
  heading: {
    color: '#20d9ff',
    marginTop: 0
  },
  description: {
    color: '#9bb5d3',
    fontSize: '14px'
  },
  label: {
    display: 'block',
    margin: '18px 0 8px'
  },
  input: {
    width: '100%',
    padding: '12px',
    background: '#071426',
    color: 'white',
    border: '1px solid #294568',
    borderRadius: '8px',
    boxSizing: 'border-box'
  },
  previewContainer: {
    marginTop: '15px',
    textAlign: 'center'
  },
  preview: {
    width: '100%',
    maxHeight: '400px',
    objectFit: 'contain',
    borderRadius: '12px'
  },
  textarea: {
    width: '100%',
    padding: '12px',
    boxSizing: 'border-box',
    background: '#071426',
    color: 'white',
    border: '1px solid #294568',
    borderRadius: '8px',
    resize: 'vertical'
  },
  button: {
    width: '100%',
    marginTop: '18px',
    padding: '14px',
    background: '#087dff',
    color: 'white',
    border: 'none',
    borderRadius: '9px',
    fontWeight: 'bold',
    cursor: 'pointer'
  }
}

export default StoryUpload
