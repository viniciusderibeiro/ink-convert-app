import { expect, it } from 'vitest'
import ConfirmDialog from './ConfirmDialog.vue'
import { fakeDialog, mountApp } from '../test/helpers'

it('confirms, or closes without confirming', async () => {
  fakeDialog()
  const w = mountApp(ConfirmDialog, { open: false, title: 'Apagar', message: 'Tudo?' })
  await w.setProps({ open: true })
  expect(w.get('dialog').attributes('open')).toBeDefined()
  const [cancel, confirm] = w.findAll('button')
  await cancel!.trigger('click')
  expect(w.emitted('confirm')).toBeUndefined()
  await confirm!.trigger('click')
  expect(w.emitted('confirm')).toHaveLength(1)
  expect(w.emitted('update:open')?.at(-1)).toEqual([false])
})
