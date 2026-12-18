import { readFileSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Button, ButtonDot } from '../../src/app/components/ui/button'
import { Field } from '../../src/app/components/ui/field'
import { Input } from '../../src/app/components/ui/input'
import { Textarea } from '../../src/app/components/ui/textarea'
import { Search } from '../../src/app/components/ui/search'
import { Segmented, SegmentedItem } from '../../src/app/components/ui/segmented'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../src/app/components/ui/tabs'
import { Select, SelectTrigger, SelectValue } from '../../src/app/components/ui/select'
import { Checkbox } from '../../src/app/components/ui/checkbox'
import { RadioGroup, RadioGroupItem } from '../../src/app/components/ui/radio-group'
import { Switch } from '../../src/app/components/ui/switch'
import { OptionLabel } from '../../src/app/components/ui/label'
import { cn } from '../../src/lib/utils'

const noop = () => {}

describe('cn', () => {
  it('keeps a token type utility beside a token colour', () => {
    expect(cn('text-button text-ink')).toBe('text-button text-ink')
  })

  it('lets a later token size replace an earlier one', () => {
    expect(cn('h-control', 'h-control-small')).toBe('h-control-small')
  })
})

describe('Button', () => {
  it('offers primary, default and ghost, and defaults to default', () => {
    expect(renderToStaticMarkup(<Button>Go</Button>)).toContain('data-variant="default"')
    expect(renderToStaticMarkup(<Button variant="primary">Go</Button>)).toContain('data-variant="primary"')
    expect(renderToStaticMarkup(<Button variant="ghost">Go</Button>)).toContain('data-variant="ghost"')
  })

  it('stays a disabled button rather than faded', () => {
    const html = renderToStaticMarkup(<Button disabled>Save profile</Button>)
    expect(html).toContain('disabled=""')
    expect(html).toContain('disabled:border-dashed')
    expect(html).not.toContain('opacity')
  })

  it('shows a held state with a dot and a word', () => {
    const html = renderToStaticMarkup(
      <Button size="sm" aria-pressed="true">
        <ButtonDot on /> Live
      </Button>,
    )
    expect(html).toContain('aria-pressed="true"')
    expect(html).toContain('data-state="on"')
    expect(html).toContain('Live')
  })
})

describe('Field', () => {
  it('names the control by its label alone, and describes it by its hint', () => {
    const html = renderToStaticMarkup(
      <Field id="displayName" label="Display name" optional hint="Shown in the profile list">
        <Input name="displayName" />
      </Field>,
    )
    expect(html.startsWith('<div')).toBe(true)
    expect(html).toMatch(/<label[^>]*for="displayName"[^>]*>Display name<span[^>]*> \(optional\)<\/span><\/label>/)
    expect(html).toContain('id="displayName-hint"')
    expect(html).toMatch(/<input[^>]*id="displayName"[^>]*aria-describedby="displayName-hint"/)
    expect(html.indexOf('Shown in the profile list')).toBeLessThan(html.indexOf('<input'))
  })

  it('marks an invalid control and says what is wrong under it, with the alert icon', () => {
    const html = renderToStaticMarkup(
      <Field id="profileId" label="Profile ID" hint="e.g. customer-123" error="A profile ID cannot contain spaces.">
        <Input mono />
      </Field>,
    )
    expect(html).toMatch(/<input[^>]*id="profileId"[^>]*aria-describedby="profileId-hint profileId-error"[^>]*aria-invalid="true"/)
    expect(html).toMatch(/id="profileId-error"[^>]*>.*lucide-triangle-alert/)
    expect(html.indexOf('<input')).toBeLessThan(html.indexOf('A profile ID cannot contain spaces.'))
  })

  it('hands the control props to a render function when the control sits in a group', () => {
    const html = renderToStaticMarkup(
      <Field id="ids" label="Profile IDs" hint="One per line">
        {(control) => (
          <span>
            <Textarea mono {...control} />
          </span>
        )}
      </Field>,
    )
    expect(html).toMatch(/<textarea[^>]*id="ids"[^>]*aria-describedby="ids-hint"/)
    expect(html).toContain('ruled-lines')
  })
})

describe('Search', () => {
  it('shows the shortcut hint while empty', () => {
    const html = renderToStaticMarkup(<Search value="" onClear={noop} onChange={noop} aria-label="Search profiles" />)
    expect(html).toContain('type="search"')
    expect(html).toContain('>/</kbd>')
    expect(html).toContain('aria-keyshortcuts="/"')
    expect(html).not.toContain('Clear search')
  })

  it('swaps the hint for its clear button once it holds text', () => {
    const html = renderToStaticMarkup(<Search value="abc" onClear={noop} onChange={noop} aria-label="Search profiles" />)
    expect(html).not.toContain('<kbd')
    expect(html).toContain('aria-label="Clear search"')
  })
})

describe('Segmented', () => {
  it('is a radio group whose chosen segment is checked', () => {
    const html = renderToStaticMarkup(
      <Segmented value="utc" aria-label="Time zone">
        <SegmentedItem value="local">Local</SegmentedItem>
        <SegmentedItem value="utc">UTC</SegmentedItem>
      </Segmented>,
    )
    expect(html).toContain('role="radiogroup"')
    expect(html).toMatch(/role="radio" aria-checked="true"[^>]*>UTC</)
    expect(html).toMatch(/role="radio" aria-checked="false"[^>]*>Local</)
  })
})

describe('Tabs', () => {
  it('marks the selected tab and shows only its panel', () => {
    const html = renderToStaticMarkup(
      <Tabs value="single">
        <TabsList aria-label="Scenario mode">
          <TabsTrigger value="single">Single</TabsTrigger>
          <TabsTrigger value="sequence">Sequence</TabsTrigger>
        </TabsList>
        <TabsContent value="single">single panel</TabsContent>
        <TabsContent value="sequence">sequence panel</TabsContent>
      </Tabs>,
    )
    expect(html).toContain('role="tablist"')
    expect(html).toMatch(/aria-selected="true"[^>]*>Single</)
    expect(html).toContain('single panel')
    expect(html).not.toContain('sequence panel')
  })
})

describe('Select', () => {
  it('draws the trigger as a field with the chevrons icon', () => {
    const html = renderToStaticMarkup(
      <Select value="a">
        <SelectTrigger aria-label="Step 1">
          <SelectValue placeholder="Pick a scenario" />
        </SelectTrigger>
      </Select>,
    )
    expect(html).toContain('role="combobox"')
    expect(html).toContain('lucide-chevrons-up-down')
  })
})

describe('selection controls', () => {
  it('draws a checked checkbox, a selected radio and an on switch by role and state', () => {
    const html = renderToStaticMarkup(
      <div>
        <OptionLabel><Checkbox defaultChecked /> Capture profile keys</OptionLabel>
        <RadioGroup defaultValue="search">
          <OptionLabel><RadioGroupItem value="search" /> Matching the search</OptionLabel>
        </RadioGroup>
        <OptionLabel><Switch defaultChecked /> Live</OptionLabel>
      </div>,
    )
    expect(html).toMatch(/role="checkbox" aria-checked="true"/)
    expect(html).toMatch(/role="radio" aria-checked="true"/)
    expect(html).toMatch(/role="switch" aria-checked="true"/)
  })
})

describe('primitive sources', () => {
  const files = [
    'button', 'input', 'textarea', 'label', 'select', 'dropdown-menu', 'checkbox', 'radio-group',
    'switch', 'field', 'search', 'segmented', 'tabs', 'menu-list',
  ].map((name) => `src/app/components/ui/${name}.${name === 'menu-list' ? 'ts' : 'tsx'}`)
    .concat('src/app/components/SearchClearButton.tsx')

  it.each(files)('%s uses tokens only', (file) => {
    const source = readFileSync(file, 'utf8')
    expect(source).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(|oklch\(/i)
    expect(source).not.toMatch(/\bshadow-|\brounded-(full|sm|md|lg|xl)\b|\bring-/)
    expect(source).not.toMatch(/\bdark:/)
    expect(source).not.toMatch(/--(surface|accent|success|warning-|destructive|radius-[sm]\b)/)
    expect(source).not.toMatch(/\b(bg|text|border)-(primary|secondary|muted|accent|destructive|foreground|background|input|popover|ring)\b/)
  })
})

describe('button call sites', () => {
  const files = [
    'src/app/(ui)/catalog/EndpointView.tsx',
    'src/app/(ui)/global-mocks/GlobalMocksForm.tsx',
    'src/app/(ui)/logs/ClearLogsMenu.tsx',
    'src/app/(ui)/page.tsx',
    'src/app/(ui)/profiles/BulkProfileMode.tsx',
    'src/app/(ui)/profiles/CopyProfileIdButton.tsx',
    'src/app/(ui)/profiles/DeleteProfileButton.tsx',
    'src/app/(ui)/profiles/MockAllPassthroughButton.tsx',
    'src/app/(ui)/profiles/ProfilePageHeader.tsx',
    'src/app/(ui)/profiles/RecentActivity.tsx',
    'src/app/components/ThemeToggle.tsx',
  ]

  it.each(files)('%s uses tokens only', (file) => {
    const source = readFileSync(file, 'utf8')
    expect(source).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(|oklch\(/i)
    expect(source).not.toMatch(/\bshadow-|\brounded-full\b/)
    expect(source).not.toMatch(/--(surface|accent|success|warning-|destructive|radius-[sm]\b)/)
  })
})
