import React from 'react'
import { Card, CardTitle } from './components/ui/card.jsx'
import { Button } from './components/ui/button.jsx'
import { Badge } from './components/ui/badge.jsx'
import { BANDS, ChartLegend, DailyChart, HourlyChart } from './chart.jsx'
import { RequestsTable } from './requests-table.jsx'
import { PricePanel } from './price-panel.jsx'
import { POLL_MS, useMeasuredWidth, useReport } from './api.js'
import { cacheHit, group, isPeak, money, pad2, percent, scale, todayKey, tokens } from './format.js'
import { cn } from './lib/utils.js'

const WINDOWS = [7, 14, 30]
/** Days fetched while the page shows a single day: enough for the footer and the price table. */
const DEFAULT_WINDOW = 14

/** Two-option switch: the window, and the composition bar's unit. */
function Segmented({ value, options, onChange, label }) {
  return (
    <div
      className="flex h-7 items-center gap-0.5 rounded-md border border-line bg-surface/60 p-0.5"
      role="group"
      aria-label={label}
    >
      {options.map(option => (
        <button
          key={option.value}
          type="button"
          onClick={() => onChange(option.value)}
          aria-pressed={option.value === value ? 'true' : 'false'}
          className={cn(
            'h-[22px] rounded-[5px] border px-2 text-[11px] transition-colors',
            option.value === value
              ? 'border-line bg-background font-medium text-foreground shadow-sm'
              : 'border-transparent bg-transparent text-subtle-foreground hover:text-foreground',
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

function MetricLegend({ bands, total, currency, costMode }) {
  return (
    <div
      className="dtu-metric-legend mt-2.5 grid gap-2.5 sm:gap-x-6"
      style={{ gridTemplateColumns: `repeat(${Math.max(1, bands.length)}, minmax(0, 1fr))` }}
    >
      {bands.map(band => (
        <div
          key={band.key}
          className="flex items-center justify-between gap-2 rounded-lg border border-line/70 bg-background/80 px-3 py-2"
        >
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[10.5px] text-subtle-foreground">
              <span className="h-2 w-2 shrink-0 rounded-[2px]" style={{ background: band.color }} />
              <span className="truncate">{band.label}</span>
            </div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="text-[15px] font-semibold leading-none tabular-nums text-foreground">
                {costMode ? money(band.value, currency) : scale(band.value)}
              </span>
              <span className="text-[10.5px] text-subtle-foreground">
                {costMode ? '' : 'tok'}
              </span>
            </div>
          </div>
          <Badge variant="secondary" className="shrink-0 font-mono text-[10px]">
            {percent(band.value, total)}
          </Badge>
        </div>
      ))}
    </div>
  )
}

/**
 * The headline reads whatever the range selector is showing: one day's totals,
 * or the totals of the window beside them. Same shape either way, because the
 * report gives `today` and `window` the same fields.
 */
function Summary({ bucket, label, costLabel, currency, costMode, onCostMode, peak, isToday, hasOffPeak = true }) {
  const hit = cacheHit(bucket)
  const parts = bucket.costParts ?? null
  const byCost = costMode && parts !== null
  const bands = BANDS
    .filter(band => band.key !== 'cacheWrite' || bucket.cacheWrite > 0)
    .map(band => ({ ...band, value: byCost ? (parts[band.key] ?? 0) : (bucket[band.key] || 0) }))
  const splitTotal = byCost ? parts.total : bucket.total
  const cost = bucket.cost === null || bucket.cost === undefined ? '未配置' : money(bucket.cost, currency)
  // A 99%-cache day makes the token split unreadable: two bands collapse to a
  // pixel. The same split priced in money is where the reading actually is.
  const canSwitch = parts !== null && parts.total > 0

  return (
    <Card className="shrink-0 border-line bg-surface/40 px-3 pb-2.5 pt-2.5 sm:px-4 sm:pb-3 sm:pt-3">
      <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-2 sm:gap-y-3">
        <div className="min-w-0">
          <div className="text-[11px] font-medium text-subtle-foreground">{label}</div>
          <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <span className="text-[30px] font-semibold leading-none tracking-tight text-foreground sm:text-[32px]">{scale(bucket.total)}</span>
            <span className="text-[12px] text-muted-foreground">tok</span>
            <Badge variant="outline" className="ml-1 font-normal">
              {group(bucket.requests)} 次结算
            </Badge>
          </div>
        </div>
        {/* On a phone the two side figures get their own row instead of being
            pushed sideways until they leave the card. */}
        <div className="flex w-full items-start justify-between gap-4 text-right sm:w-auto sm:justify-end sm:gap-10">
          <div>
            <div className="text-[11px] text-subtle-foreground">缓存命中</div>
            <div className="mt-1 text-[18px] font-semibold leading-none tracking-tight sm:text-[20px]">{hit === null ? '—' : hit}</div>
            <div className="mt-1.5 text-[10px] text-subtle-foreground">按输入 token 计</div>
          </div>
          <div className="border-l border-line pl-6">
            <div className="text-[11px] text-subtle-foreground">{costLabel}</div>
            <div className="mt-1 flex items-baseline justify-end gap-1.5">
              <span className="text-[18px] font-semibold leading-none tracking-tight sm:text-[20px]">{cost}</span>
              {isToday && hasOffPeak ? (
                <Badge
                  variant={peak ? 'warn' : 'outline'}
                  title="北京时区工作日 09:00–12:00、14:00–18:00 按全价估算，其余时间按 5 折；法定节假日不作特殊处理。"
                >
                  现在{peak ? '高峰 ×1' : '空闲 ×0.5'}
                </Badge>
              ) : null}
            </div>
            <div className="mt-1.5 text-[10px] text-subtle-foreground">
              {hasOffPeak ? '官网价 × 峰谷时段' : '按配置单价估算（全天统一价）'}
            </div>
          </div>
        </div>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-2 sm:mt-3 sm:gap-3">
        <div className="flex h-2 min-w-0 flex-1 gap-px overflow-hidden rounded-full bg-surface">
          {bands.map(band => (
            band.value > 0 ? (
              <div
                key={band.key}
                style={{ width: `${band.value / Math.max(1e-9, splitTotal) * 100}%`, background: band.color }}
              />
            ) : null
          ))}
        </div>
        {canSwitch ? (
          <Segmented
            value={byCost ? 'cost' : 'token'}
            onChange={next => onCostMode(next === 'cost')}
            label="构成口径"
            options={[{ value: 'token', label: 'token' }, { value: 'cost', label: '费用' }]}
          />
        ) : null}
      </div>
      <MetricLegend bands={bands} total={splitTotal} currency={currency} costMode={byCost} />
    </Card>
  )
}

/**
 * One card, two readings of the same report: the daily bars, and today hour by
 * hour. Both keep the request count beside the token total, since a day can be
 * expensive in a few long calls or cheap in many short ones.
 */
function TrendCard({ rows, hours, window, hasWrite, currency, today, hasOffPeak = true }) {
  const [chartRef, chartWidth] = useMeasuredWidth(1120)
  const hourly = today
  const showPeakBands = hourly && hasOffPeak
  const firstRecorded = rows.findIndex(row => row.total > 0)
  const visible = firstRecorded === -1 ? [] : rows.slice(firstRecorded)
  const dayCost = window.cost === null || window.cost === undefined ? null : money(window.cost, currency)

  const hourTotals = (hours ?? []).reduce((totals, hour) => ({
    total: totals.total + hour.total,
    requests: totals.requests + hour.requests,
    cost: hour.cost === null || hour.cost === undefined ? totals.cost : (totals.cost ?? 0) + hour.cost,
  }), { total: 0, requests: 0, cost: null })
  const hourCost = hourTotals.cost === null ? null : money(hourTotals.cost, currency)

  const summary = hourly
    ? `今天 · ${tokens(hourTotals.total)} · ${group(hourTotals.requests)} 次${hourCost === null ? '' : ` · ${hourCost}`}`
    : `最近 ${window.days} 天 · ${tokens(window.total)} · ${group(window.requests)} 次${dayCost === null ? '' : ` · ${dayCost}`}`

  return (
    <Card className="shrink-0 px-3 pb-2 pt-2.5 sm:px-4 sm:pt-3">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 sm:gap-x-3">
        <CardTitle>{hourly ? '每小时用量' : '每日用量'}</CardTitle>
        <span className="text-[11px] text-subtle-foreground">{summary}</span>
        <div className="flex-1" />
        <ChartLegend showWrite={hasWrite} peakBands={showPeakBands} />
      </div>
      <div ref={chartRef} className="mt-1">
        {hourly ? (
          hours === undefined ? (
            <div className="flex h-[176px] items-center justify-center text-[11px] text-subtle-foreground">
              这个报表没有按小时的数据：宿主端插件需要更新后重启 DSH。
            </div>
          ) : hourTotals.total === 0 ? (
            <div className="flex h-[176px] items-center justify-center text-[11px] text-subtle-foreground">
              今天还没有记录
            </div>
          ) : (
            <HourlyChart rows={hours} width={chartWidth} showWrite={hasWrite} currency={currency} peakBands={showPeakBands} />
          )
        ) : visible.length === 0 ? (
          <div className="flex h-[178px] items-center justify-center text-[11px] text-subtle-foreground">
            最近 {window.days} 天还没有记录
          </div>
        ) : (
          <DailyChart rows={visible} width={chartWidth} showWrite={hasWrite} currency={currency} />
        )}
      </div>
    </Card>
  )
}

/**
 * One line of totals instead of three lines of prose. The price list, the input
 * shape, and the "not a bill" caveat live in the price panel now; what stays
 * here is what changes per refresh plus the way into that panel.
 */
function Footer({ allTime, promptNote, unpriced, currency, onOpenPrices, hasOffPeak = true }) {
  const cost = allTime.cost === null || allTime.cost === undefined ? null : money(allTime.cost, currency)
  return (
    <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] leading-relaxed text-subtle-foreground">
      <span>
        累计 {tokens(allTime.total)} · {group(allTime.requests)} 次结算
        {cost === null ? '' : ` · 约 ${cost}`}
        {` · ${group(allTime.days)} 天 · ${group(allTime.sessions)} 个会话`}
        {allTime.since ? ` · 自 ${allTime.since}` : ''}
      </span>
      {unpriced > 0 ? (
        <span className="text-warn" title="未定价的路由按 0 估算，金额会偏低">
          · {unpriced} 个路由未定价
        </span>
      ) : null}
      <div className="flex-1" />
      {promptNote ? (
        <span className="max-w-[340px] truncate" title={promptNote}>
          输入口径已折算
        </span>
      ) : null}
      <span>{hasOffPeak ? '官网价 × 峰谷 · 非账单' : '按配置单价估算 · 非账单'}</span>
      <Button variant="ghost" size="sm" className="px-1.5" onClick={onOpenPrices} title="编辑每个路由的单价">
        单价…
      </Button>
    </div>
  )
}

/** Model route selector in the page header: "全部模型" or one used route. */
function RouteFilter({ value, routes, onChange }) {
  const options = routes.map(item => ({
    key: item.key,
    label: item.displayName ? `${item.displayName} (${item.provider})` : item.key,
  }))
  if (value && !options.some(option => option.key === value)) {
    options.unshift({ key: value, label: value })
  }
  return (
    <div className="flex items-center gap-1">
      <div className="relative flex items-center">
        <select
          aria-label="模型筛选"
          value={value}
          onChange={event => onChange(event.target.value)}
          className={cn(
            'h-7 max-w-[240px] appearance-none truncate rounded-md border bg-background pl-2.5 pr-7 text-[11px] outline-none transition-colors hover:border-line-strong focus:border-brand/60 focus:ring-2 focus:ring-brand/15',
            value ? 'border-brand/40 bg-brand/5 font-medium text-brand' : 'border-line text-foreground',
          )}
          title={value ? `当前仅统计 ${value}` : '按模型路由筛选用量与请求'}
        >
          <option value="">全部模型{routes.length > 0 ? ` (${routes.length})` : ''}</option>
          {options.map(option => (
            <option key={option.key} value={option.key}>
              {option.label}
            </option>
          ))}
        </select>
        <svg
          className="pointer-events-none absolute right-2 h-3.5 w-3.5 text-subtle-foreground"
          viewBox="0 0 16 16"
          fill="none"
          aria-hidden="true"
        >
          <path d="M4.5 6.5L8 10l3.5-3.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
      {value ? (
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7 text-[11px] text-subtle-foreground"
          onClick={() => onChange('')}
          aria-label="清除模型筛选"
          title="清除模型筛选"
        >
          ✕
        </Button>
      ) : null}
    </div>
  )
}

/**
 * A clock that ticks only while something is in flight: an elapsed time that
 * jumps every minute reads as a stuck page.
 */
function useNow(active) {
  const [now, setNow] = React.useState(() => Date.now())
  React.useEffect(() => {
    if (!active) return undefined
    setNow(Date.now())
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [active])
  return now
}

/** Main-column page opened from the left sidebar row. The `initial*` props are for the preview renderer. */
export function UsagePage({ initialPricesOpen = false, initialRange = 'today', initialRoute = '' } = {}) {
  const [range, setRange] = React.useState(initialRange)
  const [routeFilter, setRouteFilter] = React.useState(initialRoute)
  const [costMode, setCostMode] = React.useState(false)
  const [pricesOpen, setPricesOpen] = React.useState(initialPricesOpen)
  // Today needs no window; a numeric range fetches exactly its own days.
  const days = range === 'today' ? DEFAULT_WINDOW : range
  const report = useReport(days, routeFilter)
  const data = report.data
  const hasPending = Array.isArray(data?.requests) && data.requests.some(row => row.pending === true)
  const now = useNow(hasPending)

  if (data === undefined) {
    return (
      <div
        className="dtu-root flex h-full flex-col items-center justify-center gap-2 text-[11px] text-subtle-foreground"
        role="region"
        aria-label="用量"
      >
        {report.status === 'error' ? (
          <>
            <span>无法读取本地用量数据。</span>
            <Button onClick={report.retry}>重试</Button>
          </>
        ) : (
          <span>正在读取用量…</span>
        )}
      </div>
    )
  }

  const today = data.today
  const currency = data.currency || '¥'
  const requests = Array.isArray(data.requests) ? data.requests : []
  const updated = new Date(data.generatedAt)
  const updatedAt = `${pad2(updated.getHours())}:${pad2(updated.getMinutes())}:${pad2(updated.getSeconds())}`
  const hasWrite = data.window.cacheWrite > 0
  const routes = Array.isArray(data.routes) ? data.routes : []
  const unpriced = routes.filter(route => route.price === null).length
  const selectedRoute = routeFilter ? routes.find(item => item.key === routeFilter) : undefined
  const routeBadge = routeFilter
    ? ` · ${selectedRoute?.displayName ?? routeFilter}`
    : ''
  // One selector drives the whole page: the headline, the composition bar, and
  // the chart read the same bucket, so the page cannot show two different spans.
  const isToday = range === 'today'
  const bucket = isToday ? today : data.window
  const label = `${isToday ? '今日用量' : `最近 ${data.window.days} 天用量`}${routeBadge}`
  const costLabel = isToday ? '今日估算费用' : `${data.window.days} 天估算费用`
  const isDefaultOffPeak = key =>
    !/\b(google|gemini|claude|anthropic|openai|gpt-|o1-|o3-|qwen|moonshot|kimi|glm|doubao)\b/i.test(String(key ?? ''))
  const routeSupportsOffPeak = item => {
    if (!item) return true
    if (typeof item.price?.offPeak === 'boolean') return item.price.offPeak
    return isDefaultOffPeak(item.key)
  }
  const hasOffPeak = routeFilter
    ? (selectedRoute ? routeSupportsOffPeak(selectedRoute) : isDefaultOffPeak(routeFilter))
    : (routes.length === 0 || routes.some(routeSupportsOffPeak))

  return (
    <div
      className="dtu-root relative flex h-full min-h-0 flex-col gap-2.5 overflow-y-auto overscroll-contain px-3 py-3 text-foreground sm:gap-3 sm:overflow-hidden sm:px-5 sm:py-4"
      role="region"
      aria-label="用量"
    >
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        <h1 className="text-[13px] font-semibold">用量</h1>
        <span className="hidden text-[11px] text-subtle-foreground sm:inline">更新于 {updatedAt}</span>
        <div className="flex-1" />
        <RouteFilter value={routeFilter} routes={routes} onChange={setRouteFilter} />
        <Segmented
          value={range}
          onChange={setRange}
          label="统计范围"
          options={[{ value: 'today', label: '今日' }, ...WINDOWS.map(value => ({ value, label: `${value} 天` }))]}
        />
        <Button
          variant="outline"
          size="sm"
          className="w-16 justify-center"
          onClick={report.retry}
          aria-busy={report.refreshing ? 'true' : 'false'}
          title={`每 ${POLL_MS / 1000} 秒自动刷新`}
        >
          {report.refreshing ? '刷新中…' : '刷新'}
        </Button>
      </div>

      {report.status === 'error' ? (
        <div className="shrink-0 rounded-lg border border-danger/30 bg-danger/5 px-3 py-1.5 text-[11px] text-danger">
          刷新失败（{report.error}），下面是上次的结果。
        </div>
      ) : null}

      <Summary
        bucket={bucket}
        label={label}
        costLabel={costLabel}
        currency={currency}
        costMode={costMode}
        onCostMode={setCostMode}
        peak={isPeak()}
        isToday={isToday}
        hasOffPeak={hasOffPeak}
      />
      <TrendCard
        rows={data.rows}
        hours={data.hours}
        window={data.window}
        hasWrite={hasWrite}
        currency={currency}
        today={isToday}
        hasOffPeak={hasOffPeak}
      />

      <Card className="flex flex-none flex-col overflow-hidden sm:min-h-0 sm:flex-1">
        <div className="flex shrink-0 items-center gap-2 border-b border-line px-3 py-2 sm:px-4">
          <CardTitle>最近请求</CardTitle>
          <span className="text-[11px] text-subtle-foreground">
            最近 {group(requests.length)} 条{routeBadge} · 单位 tok
          </span>
          <div className="flex-1" />
        </div>
        {/* One scroller per screen: on a phone the page scrolls through the list
            (a box sized from the pane's leftover space is the one thing a thumb
            cannot move), on a desktop the card keeps its own scroll. */}
        <div className="min-h-0 sm:flex-1 sm:overflow-y-auto sm:overscroll-contain">
          <RequestsTable
            rows={requests}
            currency={currency}
            today={todayKey()}
            activeRoute={routeFilter}
            onSelectRoute={setRouteFilter}
            now={now}
          />
        </div>
      </Card>

      <Footer
        allTime={data.allTime}
        promptNote={data.promptNote}
        unpriced={unpriced}
        currency={currency}
        onOpenPrices={() => setPricesOpen(true)}
        hasOffPeak={hasOffPeak}
      />

      <PricePanel
        open={pricesOpen}
        data={data}
        currency={currency}
        onClose={() => setPricesOpen(false)}
        onSaved={report.retry}
        onRetry={report.retry}
      />
    </div>
  )
}
