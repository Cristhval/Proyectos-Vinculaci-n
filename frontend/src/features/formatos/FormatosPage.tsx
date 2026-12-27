import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { createPortal } from 'react-dom'
import { usePermissions } from '@/hooks/usePermissions'
import toast from 'react-hot-toast'
import {
  FileText,
  Download,
  FolderOpen,
  BookOpen,
  GraduationCap,
  HardDrive,
  Tag,
  Upload,
  X,
  FileSpreadsheet,
  FileType,
} from 'lucide-react'
import { formatosApi } from '@/api/formatos'
import type { Formato, NivelFormato, TipoFormato } from '@/types/formatos'
import ConfirmModal from '@/components/ui/ConfirmModal'
import Spinner from '@/components/ui/Spinner'
import ActionIcon from '@/components/ui/ActionIcon'
import Pildora from '@/components/ui/Pildora'
import BotonActualizar from '@/components/ui/BotonActualizar'
import { CampoForm, SeccionForm, inputForm, BOTON_CANCELAR, BOTON_PRINCIPAL } from '@/components/ui/CampoForm'

const TIPO_LABELS: Record<TipoFormato, string> = {
  GUIA: 'Guía metodológica',
  FORMULACION: 'Formato de formulación',
  AVANCE: 'Informe de avance',
  FINAL: 'Informe final',
}

const TIPOS_ORDEN: TipoFormato[] = ['GUIA', 'FORMULACION', 'AVANCE', 'FINAL']

function getFileExtension(url: string | null | undefined): string {
  if (!url) return ''
  try {
    const pathname = new URL(url).pathname
    const parts = pathname.split('.')
    return parts[parts.length - 1]?.toLowerCase() || ''
  } catch {
    const parts = url.split('.')
    return parts[parts.length - 1]?.toLowerCase() || ''
  }
}

function getIconAndColor(ext: string) {
  if (ext === 'pdf') return { Icon: FileText, color: '#DC2626' }
  if (ext === 'docx' || ext === 'doc') return { Icon: FileType, color: '#2563EB' }
  if (ext === 'xlsx' || ext === 'xls') return { Icon: FileSpreadsheet, color: '#16A34A' }
  return { Icon: FileText, color: '#6B7280' }
}

function formatSize(kb: number | null): string {
  if (!kb) return ''
  if (kb < 1024) return `${kb} KB`
  return `${(kb / 1024).toFixed(1)} MB`
}

interface UploadModalProps {
  onClose: () => void
  onSubmit: (e: React.FormEvent) => void
  nombre: string
  setNombre: (v: string) => void
  nivelForm: NivelFormato
  setNivelForm: (v: NivelFormato) => void
  tipoForm: TipoFormato
  setTipoForm: (v: TipoFormato) => void
  descripcion: string
  setDescripcion: (v: string) => void
  archivo: File | null
  setArchivo: (f: File | null) => void
  dragActive: boolean
  submitting: boolean
  fileInputRef: React.RefObject<HTMLInputElement | null>
  onDrag: (e: React.DragEvent) => void
  onDrop: (e: React.DragEvent) => void
}

function UploadModalPortal({
  onClose,
  onSubmit,
  nombre,
  setNombre,
  nivelForm,
  setNivelForm,
  tipoForm,
  setTipoForm,
  descripcion,
  setDescripcion,
  archivo,
  setArchivo,
  dragActive,
  submitting,
  fileInputRef,
  onDrag,
  onDrop,
}: UploadModalProps) {
  const [visible, setVisible] = useState(false)
  const [animate, setAnimate] = useState(false)

  useEffect(() => {
    setVisible(true)
    requestAnimationFrame(() => {
      requestAnimationFrame(() => setAnimate(true))
    })
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = ''
    }
  }, [])

  const handleClose = () => {
    setAnimate(false)
    setTimeout(() => {
      setVisible(false)
      onClose()
    }, 250)
  }

  if (!visible) return null

  return createPortal(
    <div
      className="fixed inset-0 flex items-center justify-center"
      style={{
        zIndex: 99999,
        background: `rgba(0, 0, 0, ${animate ? '0.5' : '0'})`,
        backdropFilter: animate ? 'blur(6px)' : 'blur(0px)',
        WebkitBackdropFilter: animate ? 'blur(6px)' : 'blur(0px)',
        transition: 'all 250ms ease',
      }}
      onClick={handleClose}
    >
      <div
        className="bg-white w-full max-w-lg mx-4 rounded-2xl shadow-2xl"
        style={{
          padding: '28px',
          position: 'relative',
          transform: animate ? 'scale(1) translateY(0)' : 'scale(0.92) translateY(12px)',
          opacity: animate ? 1 : 0,
          transition: 'all 300ms cubic-bezier(0.16, 1, 0.3, 1)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-lg font-bold text-ink">Subir formato institucional</h2>
            <p className="mt-0.5 text-sm text-ink-muted">Documento oficial disponible para descarga.</p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Cerrar"
            className="inline-flex h-8 w-8 items-center justify-center rounded-btn text-ink-light hover:bg-[#EEF1F5] hover:text-ink transition-colors"
          >
            <X size={18} />
          </button>
        </div>
        <form onSubmit={onSubmit} className="space-y-4">
          <CampoForm label="Nombre del documento" requerido icono={FileText}>
            <input
              type="text"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Ej: Formato para Formular Proyectos de Vinculación con la Sociedad"
              className={inputForm()}
              required
            />
          </CampoForm>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <CampoForm label="Nivel" requerido icono={GraduationCap} select>
              <select
                value={nivelForm}
                onChange={(e) => setNivelForm(e.target.value as NivelFormato)}
                className={inputForm(undefined, { select: true })}
                required
              >
                <option value="PREGRADO">Pregrado</option>
                <option value="POSGRADO">Posgrado</option>
              </select>
            </CampoForm>
            <CampoForm label="Tipo" requerido icono={Tag} select>
              <select
                value={tipoForm}
                onChange={(e) => setTipoForm(e.target.value as TipoFormato)}
                className={inputForm(undefined, { select: true })}
                required
              >
                <option value="GUIA">Guía metodológica</option>
                <option value="FORMULACION">Formato de Formulación</option>
                <option value="AVANCE">Informe de Avance</option>
                <option value="FINAL">Informe Final</option>
              </select>
            </CampoForm>
          </div>
          <CampoForm label="Descripción">
            <textarea
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              rows={3}
              placeholder="Descripción breve del documento..."
              className={`${inputForm(undefined, { area: true })} resize-none`}
            />
          </CampoForm>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink">
              Archivo<span className="ml-0.5 text-naranja">*</span>
            </label>
            <div
              onDragEnter={onDrag}
              onDragLeave={onDrag}
              onDragOver={onDrag}
              onDrop={onDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`cursor-pointer rounded-xl border-[1.5px] border-dashed p-6 text-center transition-colors ${
                dragActive ? 'border-naranja bg-naranja-suave' : 'border-[#CBD5E1] bg-[#F8FAFC] hover:border-naranja/60'
              }`}
            >
              <Upload size={22} strokeWidth={1.8} className="mx-auto text-naranja mb-2" />
              <p className="text-xs text-ink-muted">
                {archivo ? (
                  <>
                    <span className="font-medium text-ink">{archivo.name}</span>{' '}
                    ({formatSize(Math.round(archivo.size / 1024))})
                  </>
                ) : (
                  'Arrastra un archivo aquí o haz clic para seleccionar'
                )}
              </p>
              <p className="text-[10px] text-ink-light mt-1">
                PDF, DOCX, XLSX · Máx. 10MB
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.docx,.xlsx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                onChange={(e) => {
                  if (e.target.files?.[0]) setArchivo(e.target.files[0])
                }}
                className="hidden"
              />
            </div>
          </div>
          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={handleClose}
              className={BOTON_CANCELAR}
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={BOTON_PRINCIPAL}
            >
              {submitting ? 'Subiendo...' : 'Subir formato'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  )
}

export default function FormatosPage() {
  const { isAdmin } = usePermissions()
  const [activeTab, setActiveTab] = useState<NivelFormato>('PREGRADO')
  const [formatos, setFormatos] = useState<Formato[]>([])
  const [loading, setLoading] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)
  const [deleteId, setDeleteId] = useState<number | null>(null)

  const [nombre, setNombre] = useState('')
  const [nivelForm, setNivelForm] = useState<NivelFormato>('PREGRADO')
  const [tipoForm, setTipoForm] = useState<TipoFormato>('GUIA')
  const [descripcion, setDescripcion] = useState('')
  const [archivo, setArchivo] = useState<File | null>(null)
  const [dragActive, setDragActive] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const fileInputRef = useRef<HTMLInputElement>(null)

  const fetchFormatos = useCallback(async (nivel?: NivelFormato) => {
    setLoading(true)
    try {
      const res = await formatosApi.list({ nivel: nivel ?? activeTab })
      const data = (res.data as any).results ?? (res.data as any)
      setFormatos(Array.isArray(data) ? data : [])
    } catch {
      toast.error('Error al cargar los formatos')
      setFormatos([])
    } finally {
      setLoading(false)
    }
  }, [activeTab])

  useEffect(() => {
    fetchFormatos()
  }, [fetchFormatos])

  const grouped = useMemo(() => {
    const map: Record<TipoFormato, Formato[]> = {
      GUIA: [],
      FORMULACION: [],
      AVANCE: [],
      FINAL: [],
    }
    for (const f of formatos) {
      if (map[f.tipo]) map[f.tipo].push(f)
    }
    return map
  }, [formatos])

  const handleDownload = useCallback((f: Formato) => {
    if (!f.archivo) {
      toast.error('El archivo no está disponible')
      return
    }
    const urlDescarga = f.archivo.startsWith('http')
      ? f.archivo
      : `${window.location.origin}${f.archivo}`
    const link = document.createElement('a')
    link.href = urlDescarga
    link.download = f.nombre
    link.target = '_blank'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    toast.success('Descargando archivo...')
  }, [])

  const handleDelete = useCallback(async () => {
    if (!deleteId) return
    try {
      await formatosApi.delete(deleteId)
      toast.success('Formato eliminado')
      fetchFormatos()
    } catch {
      toast.error('Error al eliminar el formato')
    } finally {
      setDeleteId(null)
    }
  }, [deleteId, fetchFormatos])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!nombre.trim()) {
      toast.error('El nombre del documento es obligatorio')
      return
    }
    if (!archivo) {
      toast.error('Debes seleccionar un archivo')
      return
    }
    const ext = getFileExtension(archivo.name)
    const allowed = ['pdf', 'docx', 'xlsx']
    if (!allowed.includes(ext)) {
      toast.error('Formato de archivo no permitido. Usa PDF, DOCX o XLSX')
      return
    }
    if (archivo.size > 10 * 1024 * 1024) {
      toast.error('El archivo supera el límite de 10MB')
      return
    }
    setSubmitting(true)
    const fd = new FormData()
    fd.append('nombre', nombre.trim())
    fd.append('nivel', nivelForm)
    fd.append('tipo', tipoForm)
    fd.append('descripcion', descripcion)
    fd.append('activo', 'true')
    fd.append('archivo', archivo)
    try {
      await formatosApi.create(fd)
      toast.success('Formato subido correctamente')
      setModalOpen(false)
      resetForm()
      setActiveTab(nivelForm)
      await fetchFormatos(nivelForm)
    } catch (err: any) {
      const msg = err?.response?.data?.message || err?.response?.data?.detail || 'Error al subir el formato'
      toast.error(msg)
    } finally {
      setSubmitting(false)
    }
  }

  const resetForm = () => {
    setNombre('')
    setNivelForm('PREGRADO')
    setTipoForm('GUIA')
    setDescripcion('')
    setArchivo(null)
  }

  const onDrag = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.type === 'dragenter' || e.type === 'dragover') setDragActive(true)
    else if (e.type === 'dragleave') setDragActive(false)
  }

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)
    if (e.dataTransfer.files?.[0]) setArchivo(e.dataTransfer.files[0])
  }

  const hasAny = formatos.length > 0

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl md:text-3xl font-bold text-ink tracking-tight leading-tight">
              Formatos Institucionales
            </h1>
            {!loading && (
              <span className="inline-flex items-center px-2 py-0.5 text-2xs font-semibold rounded-full bg-naranja-suave text-naranja-hover">
                {formatos.length} en {activeTab === 'PREGRADO' ? 'pregrado' : 'posgrado'}
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-ink-muted max-w-2xl">
            Documentos oficiales para la formulación y seguimiento de proyectos de
            vinculación, según la normativa de la UNL
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <BotonActualizar onActualizar={() => fetchFormatos()} mensaje="Formatos actualizados" />
          {isAdmin() && (
            <button
              onClick={() => setModalOpen(true)}
              className="rounded-btn inline-flex h-9 items-center gap-2 px-4 bg-naranja text-white text-sm font-semibold hover:bg-naranja-hover transition-colors"
            >
              <Upload size={15} />
              Subir formato
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-line">
        {(['PREGRADO', 'POSGRADO'] as NivelFormato[]).map((n) => (
          <button
            key={n}
            onClick={() => setActiveTab(n)}
            className={`relative inline-flex items-center gap-2 px-5 py-3 text-sm transition-colors ${
              activeTab === n ? 'font-semibold text-ink' : 'text-ink-muted hover:text-ink'
            }`}
          >
            {n === 'PREGRADO' ? <BookOpen size={15} strokeWidth={1.9} /> : <GraduationCap size={15} strokeWidth={1.9} />}
            {n === 'PREGRADO' ? 'Pregrado' : 'Posgrado'}
            {activeTab === n && (
              <span className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full bg-naranja" />
            )}
          </button>
        ))}
      </div>

      {/* Content */}
      {loading ? (
        <div className="flex items-center justify-center h-64">
          <Spinner size="lg" />
        </div>
      ) : !hasAny ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F3F6FA]">
            <FolderOpen size={26} strokeWidth={1.6} className="text-ink-light" />
          </div>
          <p className="text-sm text-ink-muted">
            No hay formatos disponibles para este nivel todavía
          </p>
          {isAdmin() && (
            <button
              onClick={() => setModalOpen(true)}
              className="rounded-btn mt-4 inline-flex h-9 items-center gap-2 px-4 bg-naranja text-white text-sm font-semibold hover:bg-naranja-hover transition-colors"
            >
              <Upload size={15} />
              Subir formato
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-8">
          {TIPOS_ORDEN.map((tipo) => {
            const lista = grouped[tipo]
            return (
              <div key={tipo}>
                <div className="mb-3 flex items-center gap-2">
                  <SeccionForm>{TIPO_LABELS[tipo]}</SeccionForm>
                  <span className="text-[11px] text-ink-light">{lista.length}</span>
                </div>
                {lista.length === 0 && (
                  <p className="rounded-xl border border-dashed border-line px-5 py-4 text-xs text-ink-light">Sin documentos en esta sección.</p>
                )}
                {lista.length > 0 &&
                  lista.map((f) => {
                    const ext = getFileExtension(f.archivo)
                    const { Icon, color } = getIconAndColor(ext)
                    return (
                      <div
                        key={f.id}
                        className="mb-3 flex items-center justify-between gap-3 rounded-xl border border-[#EDF0F5] bg-white px-5 py-4 shadow-[0_1px_3px_rgba(20,33,58,0.06)] transition-shadow hover:shadow-[0_4px_12px_rgba(20,33,58,0.08)]"
                      >
                        <div className="flex items-center gap-4 min-w-0">
                          <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-[#F3F6FA]">
                            <Icon size={22} strokeWidth={1.7} style={{ color }} />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-ink truncate" title={f.nombre}>
                              {f.nombre}
                            </p>
                            <div className="mt-1 flex items-center gap-1.5">
                              {ext && <Pildora icono={FileType} ancho="w-[60px]">{ext.toUpperCase()}</Pildora>}
                              {f.tamano_kb ? <Pildora icono={HardDrive} ancho="w-[76px]">{formatSize(f.tamano_kb)}</Pildora> : null}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          <button
                            onClick={() => handleDownload(f)}
                            className="inline-flex h-8 items-center gap-1.5 rounded-btn border border-ink/80 px-3 text-xs font-semibold text-ink hover:bg-ink hover:text-white transition-colors"
                          >
                            <Download size={13} />
                            Descargar
                          </button>
                          {isAdmin() && (
                            <ActionIcon icon="eliminar" enabled onClick={() => setDeleteId(f.id)} tooltipActivo="Eliminar formato" tooltipDeshabilitado="" />
                          )}
                        </div>
                      </div>
                    )
                  })
                }
              </div>
            )
          })}
        </div>
      )}

      {/* Upload Modal */}
      {modalOpen && (
        <UploadModalPortal
          onClose={() => {
            setModalOpen(false)
            resetForm()
          }}
          onSubmit={handleSubmit}
          nombre={nombre}
          setNombre={setNombre}
          nivelForm={nivelForm}
          setNivelForm={setNivelForm}
          tipoForm={tipoForm}
          setTipoForm={setTipoForm}
          descripcion={descripcion}
          setDescripcion={setDescripcion}
          archivo={archivo}
          setArchivo={setArchivo}
        dragActive={dragActive}
        submitting={submitting}
          fileInputRef={fileInputRef}
          onDrag={onDrag}
          onDrop={onDrop}
        />
      )}

      {/* Delete Confirm Modal */}
      <ConfirmModal
        isOpen={deleteId !== null}
        titulo="¿Eliminar formato?"
        mensaje="Se eliminará el formato del sistema. Esta acción no se puede deshacer."
        tono="peligro"
        confirmLabel="Eliminar formato"
        onConfirm={handleDelete}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  )
}
