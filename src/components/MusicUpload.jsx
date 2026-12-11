
import { useState } from 'react'
import { supabase } from '../lib/supabase'

function MusicUpload() {
  const [title, setTitle] = useState('')
  const [artist, setArtist] = useState('')
  const [audio, setAudio] = useState(null)
  const [cover, setCover] = useState(null)
  const [license, setLicense] = useState('')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')

  async function uploadMusic(e) {
    e.preventDefault()
    setMessage('')

    if (!title.trim() || !artist.trim() || !audio || !license.trim()) {
      setMessage('Please complete all required fields.')
      return
    }

    if (!audio.type.startsWith('audio/')) {
      setMessage('Please select a valid audio file.')
      return
    }

    if (audio.size > 50 * 1024 * 1024) {
      setMessage('Audio file must be under 50MB.')
      return
    }

    const { data: authData } = await supabase.auth.getUser()
    const user = authData?.user

    if (!user) {
      setMessage('Please log in first.')
      return
    }

    setLoading(true)

    try {
      const audioPath = `${user.id}/music/${crypto.randomUUID()}-${audio.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`

      const { error: audioError } = await supabase.storage
        .from('nexora-media')
        .upload(audioPath, audio, { contentType: audio.type })

      if (audioError) throw audioError

      const { data: audioUrlData } = supabase.storage
        .from('nexora-media')
        .getPublicUrl(audioPath)

      let coverUrl = null

      if (cover) {
        if (!cover.type.startsWith('image/')) {
          throw new Error('Please select a valid cover image.')
        }

        if (cover.size > 10 * 1024 * 1024) {
          throw new Error('Cover image must be under 10MB.')
        }

        const coverPath = `${user.id}/music-covers/${crypto.randomUUID()}-${cover.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`

        const { error: coverError } = await supabase.storage
          .from('nexora-media')
          .upload(coverPath, cover, { contentType: cover.type })

        if (coverError) throw coverError

        const { data } = supabase.storage
          .from('nexora-media')
          .getPublicUrl(coverPath)

        coverUrl = data.publicUrl
      }

      const audioUrl = audioUrlData.publicUrl

      const audioElement = new Audio(audioUrl)

      const duration = await new Promise((resolve, reject) => {
        audioElement.onloadedmetadata = () => resolve(audioElement.duration)
        audioElement.onerror = () => reject(new Error('Could not read audio duration.'))
        audioElement.load()
      })

      if (!Number.isFinite(duration) || duration <= 0) {
        throw new Error('Invalid audio duration.')
      }

      const { error: insertError } = await supabase
        .from('music_tracks')
        .insert({
          title: title.trim(),
          artist: artist.trim(),
          audio_url: audioUrl,
          cover_url: coverUrl,
          duration_seconds: duration,
          allowed_placements: ['short', 'video', 'story'],
          license_note: license.trim()
        })

      if (insertError) throw insertError

      setTitle('')
      setArtist('')
      setAudio(null)
      setCover(null)
      setLicense('')
      e.target.reset()

      setMessage('Song successfully added to NEXORA MUSIC!')
    } catch (error) {
      console.error(error)
      setMessage(error.message || 'Music upload failed.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={styles.page}>
      <div style={styles.container}>
        <h1 style={styles.heading}>NEXORA MUSIC</h1>
        <p style={styles.subtitle}>Add songs to the NEXORA MEDIA music library.</p>

        <form onSubmit={uploadMusic} style={styles.form}>
          <label style={styles.label}>Song title</label>
          <input
            style={styles.input}
            value={title}
            onChange={e => setTitle(e.target.value)}
            placeholder="Enter song title"
          />

          <label style={styles.label}>Artist</label>
          <input
            style={styles.input}
            value={artist}
            onChange={e => setArtist(e.target.value)}
            placeholder="Enter artist name"
          />

          <label style={styles.label}>Audio file</label>
          <input
            style={styles.input}
            type="file"
            accept="audio/*"
            onChange={e => setAudio(e.target.files?.[0] || null)}
          />

          <label style={styles.label}>Cover image (optional)</label>
          <input
            style={styles.input}
            type="file"
            accept="image/*"
            onChange={e => setCover(e.target.files?.[0] || null)}
          />

          <label style={styles.label}>Music licence / permission</label>
          <textarea
            style={styles.textarea}
            value={license}
            onChange={e => setLicense(e.target.value)}
            placeholder="Explain why NEXORA MEDIA is allowed to use this song."
          />

          <button style={styles.button} disabled={loading}>
            {loading ? 'UPLOADING...' : 'ADD SONG TO LIBRARY'}
          </button>

          {message && <p style={styles.message}>{message}</p>}
        </form>
      </div>
    </div>
  )
}

const styles = {
  page: {
    minHeight: '100vh',
    background: '#060b16',
    color: '#fff',
    padding: '35px 15px',
    fontFamily: 'Arial, sans-serif'
  },
  container: {
    maxWidth: '600px',
    margin: '0 auto',
    background: '#0d1728',
    padding: '28px',
    borderRadius: '16px',
    border: '1px solid #183a5c'
  },
  heading: {
    color: '#00d9ff',
    fontSize: '30px',
    marginBottom: '8px'
  },
  subtitle: {
    color: '#9aabc0',
    marginBottom: '25px'
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px'
  },
  label: {
    color: '#d7eaff',
    fontWeight: 'bold',
    marginTop: '8px'
  },
  input: {
    padding: '13px',
    background: '#07111f',
    color: '#fff',
    border: '1px solid #244461',
    borderRadius: '8px'
  },
  textarea: {
    minHeight: '90px',
    padding: '13px',
    background: '#07111f',
    color: '#fff',
    border: '1px solid #244461',
    borderRadius: '8px',
    resize: 'vertical'
  },
  button: {
    padding: '15px',
    background: '#00bde9',
    color: '#00121e',
    border: 'none',
    borderRadius: '8px',
    fontWeight: 'bold',
    cursor: 'pointer',
    marginTop: '15px'
  },
  message: {
    color: '#00d9ff',
    marginTop: '10px'
  }
}

export default MusicUpload
