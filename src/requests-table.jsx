import React from 'react'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './components/ui/table.jsx'
import { Badge } from './components/ui/badge.jsx'
import { cn } from './lib/utils.js'
import { clock, duration, group, isPeak, money, scale } from './format.js'

const COLUMNS = [
  { key: 'time', label: '时间', width: 'w-[90px]', help: '结算时间；悬停可看到本次请求的开始时间' },
  { key: 'state', label: '状态', width: 'w-[58px]', help: '只有失败才标出来：成功＝产出了消息，失败＝本次尝试没有产出消息' },
  { key: 'model', label: '模型', width: 'w-[240px]', help: '模型目录里的名字，点击可按该模型筛选，悬停可看到 DSH 实际路由的 provider / 模型 id' },
  { key: 'input', label: '未缓存输入', width: 'w-[100px]', numeric: true, help: '未命中缓存的输入 token；有缓存写入时以 +N 标出' },
  { key: 'cache', label: '缓存读取', width: 'w-[96px]', numeric: true, help: '命中缓存、按缓存价计费的输入 token' },
  { key: 'output', label: '输出', width: 'w-[82px]', numeric: true, help: '模型输出的 token' },
  { key: 'cost', label: '费用', width: 'w-[86px]', numeric: true, help: '按官网单价与峰谷时段估算，非账单；悬停可看本次按高峰还是空闲计' },
  { key: 'firstToken', label: '首字', width: 'w-[68px]', numeric: true, help: '请求开始到第一个流式片段的时间；未流式返回时为 —' },
  { key: 'duration', label: '耗时', width: 'w-[68px]', numeric: true, help: '本次请求从开始到结算的时间' },
]

/** One row per settlement, newest first; the provider only repeats when it changes. */
export function RequestsTable({ rows, currency = '¥', today, activeRoute = '', onSelectRoute, now = Date.now() }) {
  if (rows.length === 0) {
    return (
      <div className="px-4 py-12 text-center text-[11px] text-subtle-foreground">
        {activeRoute ? '当前筛选模型在最近记录中暂无请求。' : '还没有请求记录：一次模型调用结算后就会出现在这里。'}
      </div>
    )
  }

  /** Elapsed time of a request that has not settled yet. */
  const inflight = row => duration(Math.max(0, now - (row.start ?? row.time)))

  /** Shared by both layouts: the model cell names the catalog entry and filters on click. */
  const modelCell = (row, showProvider) => {
    const key = `${row.provider}/${row.model}`
    const isSelected = activeRoute === key
    const title = row.displayName
      ? `${row.displayName}（${row.provider}/${row.model}）`
      : `${row.provider}/${row.model}`
    const name = <span className={cn('truncate', isSelected ? 'font-medium text-brand' : 'text-foreground group-hover:text-brand')}>{row.displayName ?? row.model}</span>
    const providerChip = showProvider && row.provider ? (
      <Badge variant="secondary" className="px-1.5 py-px text-[9.5px] font-normal">{row.provider}</Badge>
    ) : null
    if (typeof onSelectRoute !== 'function') {
      return (
        <span className="inline-flex max-w-full items-center gap-1.5 truncate">
          {name}
          {providerChip}
        </span>
      )
    }
    return (
      <button
        type="button"
        onClick={() => onSelectRoute(isSelected ? '' : key)}
        className={cn(
          'group inline-flex max-w-full items-center gap-1.5 truncate rounded-md border border-transparent bg-transparent px-1.5 py-0.5 -ml-1.5 text-left transition-colors hover:bg-surface',
          isSelected && 'border-brand/25 bg-brand/10 text-brand hover:bg-brand/15',
        )}
        title={`${title} · 点击${isSelected ? '取消筛选' : '只看此模型'}`}
      >
        {name}
        {providerChip}
      </button>
    )
  }

  return (
    <>
      {/* Phones get one two-line item per settlement: a nine-column table is a
          horizontal scroll there, and the two figures worth reading on the move
          are the model, the tokens, and the money. */}
      <div className="sm:hidden">
        {rows.map((row, index) => {
          const previous = rows[index - 1]
          const showProvider = previous === undefined || previous.provider !== row.provider
          const pending = row.pending === true
          return (
            <div
              key={`m-${row.time}-${row.model}-${row.output}`}
              className={cn('border-b border-line px-3 py-2 last:border-b-0', row.failed && 'bg-danger/5')}
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="flex min-w-0 items-baseline gap-1.5">
                  {modelCell(row, showProvider)}
                </span>
                {pending ? (
                  <Badge variant="brand" title="请求正在进行，结算后才知道用量">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand" />
                    进行中
                  </Badge>
                ) : (
                  <span className="shrink-0 text-[11px] font-medium text-foreground">
                    {row.cost === null || row.cost === undefined ? '—' : money(row.cost, currency)}
                  </span>
                )}
              </div>
              <div className="mt-0.5 flex items-baseline justify-between gap-2 text-[10px] text-subtle-foreground">
                <span className="truncate">
                  {pending ? (
                    <>{clock(row.start ?? row.time, today)} 开始 · 等待上报</>
                  ) : (
                    <>
                      {clock(row.time, today)}
                      {` · 输入 ${scale(row.input)}`}
                      {` · 缓存 ${scale(row.cacheRead)}`}
                      {` · 输出 ${scale(row.output)}`}
                      {row.failed ? <span className="text-danger"> · 失败</span> : null}
                    </>
                  )}
                </span>
                <span className="shrink-0">
                  {pending ? (
                    <>已 {inflight(row)}</>
                  ) : (
                    <>
                      {duration(row.firstToken)}
                      {' / '}
                      {duration(row.duration)}
                    </>
                  )}
                </span>
              </div>
            </div>
          )
        })}
      </div>

      <div className="hidden sm:block">
        <Table className="table-fixed">
          <colgroup>
            {COLUMNS.map(column => (
              <col key={column.key} className={column.width} />
            ))}
          </colgroup>
          <TableHeader className="sticky top-0 z-10 bg-background/95 backdrop-blur">
            <TableRow className="hover:bg-transparent">
              {COLUMNS.map((column, index) => (
                <TableHead
                  key={column.key}
                  title={column.help}
                  className={cn(
                    column.numeric ? 'text-right' : 'text-left',
                    index === 0 && 'pl-4',
                    index === COLUMNS.length - 1 && 'pr-4',
                  )}
                >
                  {column.label}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row, index) => {
              const previous = rows[index - 1]
              const showProvider = previous === undefined || previous.provider !== row.provider
              const pending = row.pending === true
              return (
                <TableRow key={`${row.time}-${row.model}-${row.output}`} className={row.failed ? 'bg-danger/5' : undefined}>
                  <TableCell
                    className="pl-4 text-[11px] text-subtle-foreground"
                    title={
                      row.start === null || row.start === undefined
                        ? undefined
                        : pending
                          ? `开始 ${clock(row.start, today)} · 还没有结算`
                          : `开始 ${clock(row.start, today)} · 结束 ${clock(row.time, today)}`
                    }
                  >
                    {clock(pending ? (row.start ?? row.time) : row.time, today)}
                  </TableCell>
                  <TableCell>
                    {/* Only a failure or a live request earns a mark: a column of
                        identical green dots spends width and says nothing. */}
                    {pending ? (
                      <Badge variant="brand" title="请求正在进行，结算后才知道用量">
                        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand" />
                        进行中
                      </Badge>
                    ) : row.failed ? (
                      <Badge
                        variant="danger"
                        title="本次尝试没有产出消息，用量为最后一次上报的样本"
                      >
                        <span className="h-1.5 w-1.5 rounded-full bg-danger" />
                        失败
                      </Badge>
                    ) : null}
                  </TableCell>
                  <TableCell className="truncate">
                    {modelCell(row, showProvider)}
                  </TableCell>
                  <TableCell
                    className="text-right"
                    title={pending ? '还没有结算' : `${group(row.input)} tok 未缓存 · ${group(row.cacheWrite)} tok 写入`}
                  >
                    {pending ? <span className="text-subtle-foreground">—</span> : scale(row.input)}
                    {!pending && row.cacheWrite > 0 ? (
                      <span className="ml-0.5 text-[10px] text-subtle-foreground">+{scale(row.cacheWrite)}</span>
                    ) : null}
                  </TableCell>
                  <TableCell className="text-right" title={pending ? '还没有结算' : `${group(row.cacheRead)} tok`}>
                    {pending ? <span className="text-subtle-foreground">—</span> : scale(row.cacheRead)}
                  </TableCell>
                  <TableCell className="text-right">
                    {pending ? <span className="text-subtle-foreground">—</span> : scale(row.output)}
                  </TableCell>
                  <TableCell
                    className="pr-0 text-right font-medium"
                    title={row.cost === null || row.cost === undefined
                      ? (pending ? '还没有结算' : undefined)
                      : `${row.offPeak === false ? '全天统一单价' : (isPeak(row.time) ? '高峰 ×1' : '空闲 ×0.5')} · 官网价估算，非账单`}
                  >
                    {row.cost === null || row.cost === undefined ? (
                      <span className="font-normal text-subtle-foreground">—</span>
                    ) : (
                      money(row.cost, currency)
                    )}
                  </TableCell>
                  <TableCell className="text-right text-[11px] text-subtle-foreground">
                    {duration(row.firstToken)}
                  </TableCell>
                  <TableCell className="pr-4 text-right text-[11px] text-subtle-foreground">
                    {pending ? `已 ${inflight(row)}` : duration(row.duration)}
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </div>
    </>
  )
}
