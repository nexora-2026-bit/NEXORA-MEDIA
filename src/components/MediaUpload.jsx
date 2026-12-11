
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import MusicPicker from './MusicPicker'

function getVideoDetails(file) {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video')
    const objectUrl = URL.createObjectURL(file)

    video.preload = 'metadata'

    video.onloadedmetadata = () => {
      const details = {
        width: video.videoWidth,
        height: video.videoHeight,
        duration: video.duration
      }

      URL.revokeObjectURL(objectUrl)
      resolve(details)
    }

    video.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      reject(new Error('Could not read this video. Try another video.'))
    }

    video.src = objectUrl
  })
}

function MediaUpload({ user, onPostCreated }) {
  const [postType, setPostType] = useState('text')
  const [file, setFile] = useState(null)
  const [thumbnail, setThumbnail] = useState(null)
  const [thumbnailPreview, setThumbnailPreview] = useState('')
  const [caption, setCaption] = useState('')
  const [videoInfo, setVideoInfo] = useState(null)
  const [selectedMusic, setSelectedMusic] = useState(null)
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (!thumbnail) {
      setThumbnailPreview('')
      return
    }

    const url = URL.createObjectURL(thumbnail)
    setThumbnailPreview(url)

    return () => URL.revokeObjectURL(url)
  }, [thumbnail])

  function handleTypeChange(value) {
    setPostType(value)
    setFile(null)
    setThumbnail(null)
    setVideoInfo(null)
    setSelectedMusic(null)
    setMessage('')

    const fileInput = document.getElementById('nexora-media-file')
    const thumbnailInput = document.getElementById('nexora-thumbnail-file')

    if (fileInput) fileInput.value = ''
    if (thumbnailInput) thumbnailInput.value = ''
  }

  async function handleFileChange(event) {
    const selectedFile = event.target.files?.[0]

    setFile(null)
    setThumbnail(null)
    setVideoInfo(null)
    setSelectedMusic(null)
    setMessage('')

    if (!selectedFile) return

    if (selectedFile.size > 50 * 1024 * 1024) {
      setMessage('File is too large. Maximum upload size is 50 MB.')
      event.target.value = ''
      return
    }

    if (postType === 'image') {
      if (!selectedFile.type.startsWith('image/')) {
        setMessage('Please select an image for this post.')
        event.target.value = ''
        return
      }

      setFile(selectedFile)
      return
    }

    if (postType === 'video' || postType === 'short') {
      if (!selectedFile.type.startsWith('video/')) {
        setMessage('Please select a video file.')
        event.target.value = ''
        return
      }

      setFile(selectedFile)

      try {
        const details = await getVideoDetails(selectedFile)
        setVideoInfo(details)

        if (postType === 'short') {
          if (details.width >= details.height) {
            setMessage('Shorts must be portrait videos. This video is landscape.')
          } else if (details.width / details.height > 0.8) {
            setMessage('This video is too wide for NEXORA SHORTS. Choose a more vertical video.')
          } else if (details.duration > 60) {
            setMessage('Shorts cannot be longer than 60 seconds.')
          }
        }
      } catch (error) {
        setMessage(error.message)
        setFile(null)
        setVideoInfo(null)
        event.target.value = ''
      }
    }
  }

  function handleThumbnailChange(event) {
    const selectedThumbnail = event.target.files?.[0]

    setThumbnail(null)
    setMessage('')

    if (!selectedThumbnail) return

    if (!selectedThumbnail.type.startsWith('image/')) {
      setMessage('Your thumbnail must be an image.')
      event.target.value = ''
      return
    }

    if (selectedThumbnail.size > 10 * 1024 * 1024) {
      setMessage('Thumbnail must be 10 MB or smaller.')
      event.target.value = ''
      return
    }

    setThumbnail(selectedThumbnail)
  }

  async function handlePublish(event) {
    event.preventDefault()
    setMessage('')

    if (!user) {
      setMessage('Please log in before publishing.')
      return
    }

    const cleanCaption = caption.trim()

    if (postType === 'text' && !cleanCaption) {
      setMessage('Write something before publishing your text post.')
      return
    }

    if (postType !== 'text' && !file) {
      setMessage('Please select a file first.')
      return
    }

    const isVideo = file?.type.startsWith('video/')

    if (postType === 'short') {
      if (!videoInfo) {
        setMessage('Please wait for the video information to load.')
        return
      }

      if (videoInfo.width >= videoInfo.height) {
        setMessage('Shorts must be portrait videos.')
        return
      }

      if (videoInfo.width / videoInfo.height > 0.8) {
        setMessage('Please select a more vertical video for Shorts.')
        return
      }

      if (videoInfo.duration <= 0 || videoInfo.duration > 60) {
        setMessage('Shorts must be between 1 and 60 seconds.')
        return
      }
    }

    setLoading(true)

    let uploadedMediaPath = null
    let uploadedThumbnailPath = null

    try {
      let mediaUrl = null
      let thumbnailUrl = null

      if (file) {
        const extension =
          file.name.split('.').pop()?.toLowerCase() || 'bin'

        const mediaPath =
          `${user.id}/${crypto.randomUUID()}.${extension}`

        const { error: mediaUploadError } = await supabase.storage
          .from('nexora-media')
          .upload(mediaPath, file, {
            cacheControl: '3600',
            upsert: false,
            contentType: file.type
          })

        if (mediaUploadError) throw mediaUploadError

        uploadedMediaPath = mediaPath

        const { data: mediaPublicData } = supabase.storage
          .from('nexora-media')
          .getPublicUrl(mediaPath)

        mediaUrl = mediaPublicData.publicUrl
      }

      if (isVideo && thumbnail) {
        const thumbnailExtension =
          thumbnail.name.split('.').pop()?.toLowerCase() || 'jpg'

        const thumbnailPath =
          `${user.id}/${crypto.randomUUID()}.${thumbnailExtension}`

        const { error: thumbnailUploadError } = await supabase.storage
          .from('nexora-media')
          .upload(thumbnailPath, thumbnail, {
            cacheControl: '3600',
            upsert: false,
            contentType: thumbnail.type
          })

        if (thumbnailUploadError) throw thumbnailUploadError

        uploadedThumbnailPath = thumbnailPath

        const { data: thumbnailPublicData } = supabase.storage
          .from('nexora-media')
          .getPublicUrl(thumbnailPath)

        thumbnailUrl = thumbnailPublicData.publicUrl
      }

      const postData = {
        user_id: user.id,
        post_type: postType,
        caption: cleanCaption,
        media_url: mediaUrl,
        duration_seconds: isVideo ? videoInfo?.duration : null,
        audio_track_id: selectedMusic?.id || null,
        music_start_seconds: 0,
        music_volume: 0.350,
        original_audio_volume: 1.000
      }

      if (thumbnailUrl) {
        postData.thumbnail_url = thumbnailUrl
      }

      const { error: postError } = await supabase
        .from('posts')
        .insert(postData)

      if (postError) throw postError

      setFile(null)
      setThumbnail(null)
      setCaption('')
      setVideoInfo(null)
      setSelectedMusic(null)

      setMessage('Your post has been published successfully!')

      const fileInput = document.getElementById('nexora-media-file')
      const thumbnailInput = document.getElementById('nexora-thumbnail-file')

      if (fileInput) fileInput.value = ''
      if (thumbnailInput) thumbnailInput.value = ''

      if (onPostCreated) {
        await onPostCreated()
      }
    } catch (error) {
      const pathsToRemove = [
        uploadedMediaPath,
        uploadedThumbnailPath
      ].filter(Boolean)

      if (pathsToRemove.length > 0) {
        await supabase.storage
          .from('nexora-media')
          .remove(pathsToRemove)
      }

      setMessage(error.message || 'Something went wrong while publishing.')
    } finally {
      setLoading(false)
    }
  }

  const needsFile = postType !== 'text'
  const needsVideo = postType === 'video' || postType === 'short'

  return (
    <form
      onSubmit={handlePublish}
      style={{
        background: '#101b30',
        padding: '22px',
        borderRadius: '16px',
        border: '1px solid #263b5c',
        color: 'white',
        maxWidth: '600px'
      }}
    >
      <h2 style={{ color: '#20d9ff', marginTop: 0 }}>
        Create a Post
      </h2>

      <label style={{ display: 'block', marginBottom: '8px' }}>
        What would you like to publish?
      </label>

      <select
        value={postType}
        onChange={event => handleTypeChange(event.target.value)}
        style={inputStyle}
        disabled={loading}
      >
        <option value="text">Text Post</option>
        <option value="image">Picture Post</option>
        <option value="video">Regular Video</option>
        <option value="short">NEXORA SHORTS (Portrait, max 60 seconds)</option>
      </select>

      {needsFile && (
        <>
          <label style={{ display: 'block', margin: '16px 0 8px' }}>
            Select your {postType === 'image' ? 'picture' : 'video'}
          </label>

          <input
            id="nexora-media-file"
            type="file"
            accept={
              postType === 'image'
                ? 'image/*'
                : 'video/mp4,video/webm,video/quicktime'
            }
            onChange={handleFileChange}
            style={{ ...inputStyle, padding: '12px' }}
            disabled={loading}
          />
        </>
      )}

      {file && file.type.startsWith('image/') && (
        <img
          src={URL.createObjectURL(file)}
          alt="Post preview"
          style={{
            width: '100%',
            maxHeight: '300px',
            objectFit: 'contain',
            marginTop: '15px',
            borderRadius: '10px'
          }}
        />
      )}

      {videoInfo && (
        <p style={{ color: '#9bb5d3', fontSize: '13px' }}>
          Dimensions: {videoInfo.width} × {videoInfo.height}
          {' | '}
          Duration: {videoInfo.duration.toFixed(1)} seconds
        </p>
      )}

      {needsVideo && file && videoInfo && (
        <div style={{ marginTop: '20px' }}>
          <MusicPicker
            onSelect={setSelectedMusic}
            selectedTrackId={selectedMusic?.id}
          />

          {selectedMusic && (
            <p style={{ color: '#35e69a', fontSize: '13px' }}>
              ♫ Selected: {selectedMusic.title} — {selectedMusic.artist}
            </p>
          )}
        </div>
      )}

      {needsVideo && file && (
        <>
          <label style={{ display: 'block', margin: '20px 0 8px' }}>
            Choose a thumbnail (optional)
          </label>

          <input
            id="nexora-thumbnail-file"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleThumbnailChange}
            style={{ ...inputStyle, padding: '12px' }}
            disabled={loading}
          />

          {thumbnailPreview && (
            <div style={{ marginTop: '14px' }}>
              <p style={{ color: '#20d9ff', fontSize: '14px' }}>
                Thumbnail preview
              </p>

              <img
                src={thumbnailPreview}
                alt="Video thumbnail preview"
                style={{
                  width: '100%',
                  maxHeight: '260px',
                  objectFit: 'contain',
                  borderRadius: '10px',
                  border: '1px solid #294568'
                }}
              />

              <button
                type="button"
                onClick={() => {
                  setThumbnail(null)
                  const input = document.getElementById('nexora-thumbnail-file')
                  if (input) input.value = ''
                }}
                style={{
                  marginTop: '8px',
                  padding: '8px 12px',
                  background: '#273952',
                  color: 'white',
                  border: 'none',
                  borderRadius: '7px',
                  cursor: 'pointer'
                }}
              >
                Remove thumbnail
              </button>
            </div>
          )}
        </>
      )}

      <label style={{ display: 'block', margin: '16px 0 8px' }}>
        {postType === 'text' ? 'Write your post' : 'Caption'}
      </label>

      <textarea
        value={caption}
        onChange={event => setCaption(event.target.value)}
        placeholder={
          postType === 'text'
            ? 'What is happening? Share your thoughts...'
            : 'Write something about your post...'
        }
        rows={postType === 'text' ? 6 : 4}
        maxLength={5000}
        style={{
          ...inputStyle,
          resize: 'vertical'
        }}
        disabled={loading}
      />

      <small style={{ color: '#829bb5' }}>
        {caption.length}/5000 characters
      </small>

      {message && (
        <p style={{
          color: message.includes('successfully')
            ? '#35e69a'
            : '#ff7777'
        }}>
          {message}
        </p>
      )}

      <button
        type="submit"
        disabled={loading}
        style={{
          width: '100%',
          padding: '14px',
          marginTop: '14px',
          background: loading ? '#40516a' : '#087dff',
          color: 'white',
          border: 'none',
          borderRadius: '9px',
          fontWeight: 'bold',
          cursor: loading ? 'not-allowed' : 'pointer'
        }}
      >
        {loading ? 'Publishing...' : 'Publish Post'}
      </button>
    </form>
  )
}

const inputStyle = {
  width: '100%',
  boxSizing: 'border-box',
  padding: '13px',
  background: '#071426',
  color: 'white',
  border: '1px solid #294568',
  borderRadius: '8px',
  outline: 'none'
}

export default MediaUpload
