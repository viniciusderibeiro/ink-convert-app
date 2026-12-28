import { computed } from 'vue'
import { useQueueStore } from '../stores/queue'
import { useDownload } from './useDownload'

/** Baixa todos os resultados da fila. */
export function useDownloadAll() {
  const queue = useQueueStore()
  const { downloadFile, downloadArchive } = useDownload()
  const finished = computed(() => queue.items.filter((i) => i.status === 'done' && i.jobId))

  /** Um único arquivo vai direto; vários vão em um ZIP, para o navegador não abrir um aviso por arquivo. */
  function downloadAll() {
    const outputs = finished.value.flatMap((i) => i.report?.outputs ?? [])
    const ids = finished.value.map((i) => i.jobId!)
    void (outputs.length === 1 ? downloadFile(ids[0]!, outputs[0]!.name) : downloadArchive(ids))
  }

  return { canDownload: computed(() => finished.value.length > 0), downloadAll }
}
