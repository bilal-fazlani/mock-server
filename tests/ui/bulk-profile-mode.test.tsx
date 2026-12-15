import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { Catalog } from '../../src/lib/catalog/types'
import { planBulkSave } from '../../src/lib/profiles/bulk-ids'
import { BulkProfileProvider, bulkSaveLabel } from '../../src/app/(ui)/profiles/BulkProfileMode'
import { ProfileForm } from '../../src/app/(ui)/profiles/ProfileForm'
import { ProfilePageHeader } from '../../src/app/(ui)/profiles/ProfilePageHeader'

const catalog: Catalog = { systems: [] }
const profile = { profileId: 'c1', endpointScenarios: {}, createdAt: new Date(), modifiedAt: new Date() }

function summary(ids: string[], existing: string[], policy: 'skip' | 'overwrite') {
  const set = new Set(existing)
  return { ids, duplicates: 0, existing: ids.filter((id) => set.has(id)), plan: planBulkSave(ids, set, policy) }
}

describe('bulk profile mode', () => {
  it('offers "Create several" on a new profile, starting in single mode', () => {
    const html = renderToStaticMarkup(
      <BulkProfileProvider existingProfileIds={[]}>
        <ProfilePageHeader title="New mock profile" bulkTitle="New mock profiles" formId="profile-form" />
        <ProfileForm catalog={catalog} passthroughAsDefault={false} />
      </BulkProfileProvider>,
    )
    expect(html).toContain('Create several')
    expect(html).toContain('name="profileId"')
    expect(html).not.toContain('name="profileIds"')
    expect(html).toContain('>New mock profile</h1>')
    expect(html).toContain('Save profile')
  })

  it('has no bulk mode when editing a saved profile', () => {
    const html = renderToStaticMarkup(
      <BulkProfileProvider existingProfileIds={['c1']}>
        <ProfileForm catalog={catalog} profile={profile} passthroughAsDefault={false} />
      </BulkProfileProvider>,
    )
    expect(html).not.toContain('Create several')
  })

  it('has no bulk mode outside the new-profile page', () => {
    const html = renderToStaticMarkup(<ProfileForm catalog={catalog} passthroughAsDefault={false} />)
    expect(html).not.toContain('Create several')
  })

  it('labels the save button with what the batch will do', () => {
    expect(bulkSaveLabel(summary([], [], 'skip'))).toBe('Create profiles')
    expect(bulkSaveLabel(summary(['a'], [], 'skip'))).toBe('Create 1 profile')
    expect(bulkSaveLabel(summary(['a', 'b', 'c'], ['b'], 'skip'))).toBe('Create 2 profiles')
    expect(bulkSaveLabel(summary(['a', 'b', 'c'], ['b'], 'overwrite'))).toBe('Save 3 profiles')
    expect(bulkSaveLabel(summary(['b'], ['b'], 'skip'))).toBe('Create profiles')
  })
})
