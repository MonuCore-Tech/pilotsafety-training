'use client'

import { useRef, useEffect, useState, useCallback } from 'react'

interface SignatureCanvasProps {
  onSignatureChange: (dataUrl: string | null) => void
}

export default function SignatureCanvas({ onSignatureChange }: SignatureCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [isDrawing, setIsDrawing] = useState(false)
  const [isEmpty, setIsEmpty] = useState(true)
  const lastPos = useRef<{ x: number; y: number } | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    // Set canvas resolution
    const rect = canvas.getBoundingClientRect()
    canvas.width = rect.width * window.devicePixelRatio
    canvas.height = rect.height * window.devicePixelRatio
    ctx.scale(window.devicePixelRatio, window.devicePixelRatio)
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.strokeStyle = '#1A1A1A'
    ctx.lineWidth = 2.5

    drawPlaceholder(ctx, rect.width, rect.height)
  }, [])

  function drawPlaceholder(ctx: CanvasRenderingContext2D, w: number, h: number) {
    ctx.fillStyle = '#aaa'
    ctx.font = '16px -apple-system, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('Sign here ✍', w / 2, h / 2 + 6)
  }

  function getPos(e: React.MouseEvent | React.TouchEvent): { x: number; y: number } | null {
    const canvas = canvasRef.current
    if (!canvas) return null
    const rect = canvas.getBoundingClientRect()

    if ('touches' in e) {
      const touch = e.touches[0]
      return {
        x: touch.clientX - rect.left,
        y: touch.clientY - rect.top,
      }
    } else {
      return {
        x: (e as React.MouseEvent).clientX - rect.left,
        y: (e as React.MouseEvent).clientY - rect.top,
      }
    }
  }

  function startDrawing(e: React.MouseEvent | React.TouchEvent) {
    e.preventDefault()
    const pos = getPos(e)
    if (!pos) return

    if (isEmpty) {
      // Clear placeholder text
      const canvas = canvasRef.current!
      const ctx = canvas.getContext('2d')!
      ctx.clearRect(0, 0, canvas.width / window.devicePixelRatio, canvas.height / window.devicePixelRatio)
      setIsEmpty(false)
    }

    setIsDrawing(true)
    lastPos.current = pos

    const canvas = canvasRef.current!
    const ctx = canvas.getContext('2d')!
    ctx.beginPath()
    ctx.arc(pos.x, pos.y, 1, 0, Math.PI * 2)
    ctx.fillStyle = '#1A1A1A'
    ctx.fill()
  }

  function draw(e: React.MouseEvent | React.TouchEvent) {
    e.preventDefault()
    if (!isDrawing) return

    const pos = getPos(e)
    if (!pos || !lastPos.current) return

    const canvas = canvasRef.current!
    const ctx = canvas.getContext('2d')!
    ctx.beginPath()
    ctx.moveTo(lastPos.current.x, lastPos.current.y)
    ctx.lineTo(pos.x, pos.y)
    ctx.stroke()

    lastPos.current = pos
  }

  const stopDrawing = useCallback(() => {
    if (!isDrawing) return
    setIsDrawing(false)
    lastPos.current = null

    const canvas = canvasRef.current!
    onSignatureChange(canvas.toDataURL('image/png'))
  }, [isDrawing, onSignatureChange])

  function clearSignature() {
    const canvas = canvasRef.current!
    const ctx = canvas.getContext('2d')!
    const rect = canvas.getBoundingClientRect()
    ctx.clearRect(0, 0, rect.width, rect.height)
    setIsEmpty(true)
    onSignatureChange(null)
    drawPlaceholder(ctx, rect.width, rect.height)
  }

  useEffect(() => {
    window.addEventListener('mouseup', stopDrawing)
    return () => window.removeEventListener('mouseup', stopDrawing)
  }, [stopDrawing])

  return (
    <div>
      <canvas
        ref={canvasRef}
        className="signature-canvas"
        onMouseDown={startDrawing}
        onMouseMove={draw}
        onMouseUp={stopDrawing}
        onTouchStart={startDrawing}
        onTouchMove={draw}
        onTouchEnd={stopDrawing}
        style={{ width: '100%', height: '200px' }}
      />
      {!isEmpty && (
        <button
          type="button"
          onClick={clearSignature}
          style={{
            marginTop: '8px',
            background: 'none',
            border: '1px solid #ccc',
            borderRadius: '6px',
            padding: '8px 16px',
            fontSize: '14px',
            color: '#666',
            cursor: 'pointer',
          }}
        >
          ✕ Clear Signature
        </button>
      )}
    </div>
  )
}
