// A format's options as the pages offer them (FlagDef in src/formats/cliTypes.ts): the main ones in a row, the others
// under "Tuỳ chỉnh", closed until opened. Used by the drafts' step of Làm video mới and by the video page. Every word
// shown about an option comes from the format; this file only lays them out.
import { useId, useState } from "react";
import { ChevronDown } from "lucide-react";
import { Button, Checkbox, ChoiceTile, ChoiceTileTitle, cn, Field, NativeSelect, Segment, Segmented } from "@/ui";
import type { FlagDef, FlagPart } from "./data";

export type FlagValues = Record<string, string | boolean>;

// The options a page offers: every switch, and every valued option that lists its choices or parts.
export const shownFlags = (defs: FlagDef[]) => defs.filter((d) => !d.valued || d.choices?.length || d.parts?.length);

// What was chosen for a video, in a few words for its card ("Phòng ngủ · Rơi xuống, Đu dây"): the labels of the values it
// has, a whole choice before those of parts. Nothing for what it leaves at its default.
export function lookText(defs: FlagDef[], values: FlagValues): string {
  const whole: string[] = [];
  const parts: string[] = [];
  for (const d of defs) {
    const v = values[d.name];
    if (v === true && d.at === "script" && d.label) whole.push(d.label);
    if (typeof v !== "string" || (d.needs && !values[d.needs])) continue;
    const choice = d.choices?.find((c) => c.value === v);
    if (choice) whole.push(choice.label);
    if (!d.parts) continue;
    const own = readParts(v);
    for (const p of d.parts) {
      const labels = p.choices.filter((c) => own[p.key]?.includes(c.value)).map((c) => c.label);
      if (labels.length) parts.push(labels.join(", "));
    }
  }
  return [...whole, ...parts].join(" · ");
}

// "intro:title+countdown,letter:drop" <-> { intro: ["title", "countdown"], letter: ["drop"] }
const readParts = (value: string): Record<string, string[]> =>
  Object.fromEntries(
    value
      .split(",")
      .filter(Boolean)
      .map((p) => [p.split(":")[0], (p.split(":")[1] ?? "").split("+").filter(Boolean)]),
  );
// the list's own entry for a refined preset (no option value can start with a NUL)
const CUSTOM = "\u0000custom";
const sameList = (a: string[] = [], b: string[] = []) => a.length === b.length && a.every((x) => b.includes(x));

// A valued option as a list of its choices; the first, "" = no value: the format picks as it does by itself
// applied = the choice that applies then, when the page knows it: the first
// says which ("Mặc định: Pha trộn"), else "Mặc định". custom = the option's value has been refined
// elsewhere: the list says so on a choice of its own. The hint of the choice that applies is always shown under the list.
// busy = a change is being saved: the list keeps the focus and ignores changes meanwhile.
export function ChoiceField({
  def,
  value,
  applied,
  custom,
  disabled,
  busy = false,
  onChange,
}: {
  def: FlagDef;
  value: string;
  applied?: string;
  custom?: string;
  disabled?: boolean;
  busy?: boolean;
  onChange: (value: string) => void;
}) {
  const defaultChoice = def.choices?.find((c) => c.value === applied);
  const hint = def.choices?.find((c) => c.value === (value || applied))?.hint ?? def.hint;
  // the browser's own list (not the kit's Select): every choice stays in the page's text, and the keys work as ever
  return (
    <Field label={def.label} hint={hint}>
      <NativeSelect
        className="w-full"
        value={custom ? CUSTOM : value}
        disabled={disabled}
        aria-disabled={busy || undefined}
        aria-busy={busy || undefined}
        onChange={(e) => {
          if (!busy && e.target.value !== CUSTOM) onChange(e.target.value);
        }}
      >
        {custom ? <option value={CUSTOM}>{custom}</option> : null}
        <option value="">{def.none ?? (defaultChoice ? `Mặc định: ${defaultChoice.label}` : "Mặc định")}</option>
        {def.choices?.map((c) => (
          <option key={c.value} value={c.value}>
            {c.label}
          </option>
        ))}
      </NativeSelect>
    </Field>
  );
}

// A switch: a tick box with its label (a click on the label ticks it too) and its hint under it. busy = its change is
// being saved: it keeps the focus and ignores clicks meanwhile.
export function Switch({
  label,
  hint,
  checked,
  disabled,
  busy,
  onChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  disabled?: boolean;
  busy?: boolean;
  onChange: (on: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="flex items-start gap-2.5 py-1">
      <Checkbox
        id={id}
        className="mt-0.5 aria-disabled:cursor-default aria-disabled:opacity-50"
        checked={checked}
        disabled={disabled}
        aria-disabled={busy || undefined}
        aria-busy={busy || undefined}
        aria-describedby={hint ? `${id}-hint` : undefined}
        onCheckedChange={(c) => {
          if (!busy) onChange(c === true);
        }}
      />
      <label htmlFor={id} className={cn("flex flex-col", disabled || busy ? "cursor-default" : "cursor-pointer")}>
        <span>{label}</span>
        {hint ? (
          <span id={`${id}-hint`} className="text-sm text-muted-foreground">
            {hint}
          </span>
        ) : null}
      </label>
    </div>
  );
}

// One part of a parts option: its choices as tiles with their picture, any number pressed but never none (a `single`
// part: exactly one, a tap replaces it). The chosen ones are kept in the choices' own order, whatever the order of taps.
function PartTiles({ part, chosen, disabled, busy, onChange }: { part: FlagPart; chosen: string[]; disabled?: boolean; busy?: boolean; onChange: (next: string[]) => void }) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={`${id}-name`} aria-describedby={`${id}-hint`} className="flex flex-col gap-1.5">
      <div>
        <div id={`${id}-name`} className="font-semibold">
          {part.label}
        </div>
        <div id={`${id}-hint`} className="text-sm text-muted-foreground">
          {part.hint}
          {chosen.length > 1 && !part.single ? " Các kiểu đã chọn thay phiên nhau." : ""}
        </div>
      </div>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(132px,1fr))] gap-2">
        {part.choices.map((c) => {
          const on = chosen.includes(c.value);
          const last = on && chosen.length === 1;
          return (
            <ChoiceTile
              key={c.value}
              pressed={on}
              busy={busy}
              disabled={disabled}
              title={last ? `${c.hint ?? c.label} (cần ít nhất một kiểu)` : c.hint}
              className="min-h-0 gap-1 p-1.5"
              onClick={() => {
                if (last) return;
                if (part.single) return onChange([c.value]);
                const next = on ? chosen.filter((x) => x !== c.value) : [...chosen, c.value];
                onChange(part.choices.map((x) => x.value).filter((v) => next.includes(v)));
              }}
            >
              {/* a page, not a video: the browser's own image */}
              {/* eslint-disable-next-line @remotion/warn-native-media-tag */}
              {c.image ? <img src={`/${c.image}`} alt="" width={320} height={180} loading="lazy" className="aspect-video w-full rounded-[6px] bg-muted object-cover" /> : null}
              <ChoiceTileTitle className="px-1 text-sm leading-tight">{c.label}</ChoiceTileTitle>
            </ChoiceTile>
          );
        })}
      </div>
    </div>
  );
}

// The parts of a parts option one at a time (all of them at once is a hundred pictures): a row of their names, a dot on
// those that differ from the preset, and the tiles of the one picked.
function Parts({
  parts,
  now,
  changed,
  disabled,
  busy,
  onChange,
}: {
  parts: FlagPart[];
  now: (key: string) => string[];
  changed: (key: string) => boolean;
  disabled?: boolean;
  busy?: boolean;
  onChange: (key: string, next: string[]) => void;
}) {
  const [key, setKey] = useState(parts[0].key);
  const part = parts.find((p) => p.key === key) ?? parts[0];
  return (
    <>
      {parts.length > 1 ? (
        <Segmented label="Chọn phần để chỉnh" className="flex-wrap">
          {parts.map((p) => (
            <Segment key={p.key} className="px-3 text-sm" pressed={p === part} onClick={() => setKey(p.key)}>
              {p.label}
              {changed(p.key) ? <span className="ml-1.5 inline-block size-2 rounded-full bg-primary" role="img" aria-label="đã đổi" title="Đã đổi" /> : null}
            </Segment>
          ))}
        </Segmented>
      ) : null}
      <PartTiles key={part.key} part={part} chosen={now(part.key)} disabled={disabled} busy={busy} onChange={(list) => onChange(part.key, list)} />
    </>
  );
}

type Given = { defs: FlagDef[]; values: FlagValues; applied: Record<string, string>; onChange: (next: FlagValues) => void };
const strOf = (values: FlagValues, name: string) => (typeof values[name] === "string" ? (values[name] as string) : "");

// A parts option: its parts now (over those of the preset), and how to change one. alone = there is no preset under it.
function partsIn(d: FlagDef, { defs, values, applied, onChange }: Given, alone = false) {
  const str = (name: string) => strOf(values, name);
  const preset = d.presetOf ? defs.find((x) => x.name === d.presetOf) : undefined;
  const presetValue = (d.presetOf && str(d.presetOf)) || (d.presetOf && applied[d.presetOf]) || preset?.fallback || "";
  const base = (!alone && preset?.choices?.find((c) => c.value === presetValue)?.parts) || {};
  const own = readParts(str(d.name));
  const now = (key: string) => own[key] ?? base[key] ?? [];
  const change = (key: string, list: string[]) => {
    const merged = { ...own, [key]: list };
    // only what differs from the preset is kept
    const text = (d.parts ?? [])
      .filter((p) => merged[p.key]?.length && !sameList(merged[p.key], base[p.key]))
      .map((p) => `${p.key}:${merged[p.key].join("+")}`)
      .join(",");
    const next = { ...values };
    if (text) next[d.name] = text;
    else delete next[d.name];
    onChange(next);
  };
  return { now, change, changed: (key: string) => own[key] !== undefined };
}

// The switches every video can be given alike: the format's switches of `more`, and the parts offered as a switch.
const sharedOf = (defs: FlagDef[]) => ({
  toggles: defs.filter((d) => d.more).flatMap((d) => (d.parts ?? []).filter((p) => p.toggle).map((p) => ({ d, p }))),
  switches: defs.filter((d) => d.more && !d.valued),
});
export const hasShared = (defs: FlagDef[]) => Object.values(sharedOf(defs)).some((x) => x.length);

// Whether a part offered as a switch is ticked by the values themselves, whatever the preset.
export const toggledIn = (d: FlagDef, p: FlagPart, values: FlagValues) => Boolean(p.toggle && readParts(strOf(values, d.name))[p.key]?.some((x) => p.toggle?.on.includes(x)));

/**
 * Those switches, always in sight. several = they are for several videos at once, whose styles are shared out: a part's
 * switch then says only whether all of them have it (no preset counts).
 */
export function SharedSwitches({ several = false, disabled, busy, ...given }: Given & { several?: boolean; disabled?: boolean; busy?: boolean }) {
  const { toggles, switches } = sharedOf(given.defs);
  if (!toggles.length && !switches.length) return null;
  const set = (name: string, on: boolean) => {
    const next = { ...given.values };
    if (on) next[name] = true;
    else delete next[name];
    given.onChange(next);
  };
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-x-6">
      {toggles.map(({ d, p }) => {
        const { now, change } = partsIn(d, given, several);
        const t = p.toggle!;
        const off = now(p.key).filter((x) => !t.on.includes(x));
        return (
          <Switch
            key={`${d.name}.${p.key}`}
            label={t.label}
            hint={t.hint}
            checked={now(p.key).some((x) => t.on.includes(x))}
            disabled={disabled}
            busy={busy}
            onChange={(yes) => change(p.key, yes ? t.on : several || off.length ? off : t.off)}
          />
        );
      })}
      {switches.map((d) => (
        <Switch
          key={d.name}
          label={d.label ?? d.help}
          hint={d.negated ? undefined : d.hint}
          checked={d.negated ? given.values[d.name] !== true : given.values[d.name] === true}
          disabled={disabled}
          busy={busy}
          onChange={(on) => set(d.name, d.negated ? !on : on)}
        />
      ))}
    </div>
  );
}

/**
 * The options of `defs` with their `values`; onChange gets all the values after a change (an option set back to its
 * default is left out). applied = what applies for an option left at its default, by option name (a video's page
 * knows it from the video's options: FlagDef.option). switches = also show the
 * switches outside "Tuỳ chỉnh" (the drafts' step shows only the choices there). note = a quiet line under the main options.
 */
export function FormatOptions({
  defs,
  values,
  applied = {},
  disabled,
  busy,
  switches = true,
  note,
  onChange,
}: {
  defs: FlagDef[];
  values: FlagValues;
  applied?: Record<string, string>;
  disabled?: boolean;
  busy?: boolean;
  switches?: boolean;
  note?: string;
  onChange: (next: FlagValues) => void;
}) {
  const [open, setOpen] = useState(false);
  const panel = useId();
  const shown = shownFlags(defs).filter((d) => !d.needs || values[d.needs] === true);
  const main = shown.filter((d) => !d.more && (d.valued || switches));
  // the switches of `more` are SharedSwitches, in sight above "Tuỳ chỉnh"
  const more = shown.filter((d) => d.more && d.valued);
  const str = (name: string) => strOf(values, name);
  const set = (name: string, v: string | boolean) => {
    const next = { ...values };
    if (v === "" || v === false) delete next[name];
    else next[name] = v;
    // an option of a switch goes with it
    if (v === false) for (const d of defs) if (d.needs === name) delete next[d.name];
    // a preset chosen anew drops what refined the one before
    for (const d of defs) if (d.presetOf === name) delete next[d.name];
    onChange(next);
  };

  const partsOf = (d: FlagDef) => partsIn(d, { defs, values, applied, onChange });
  // the label of a preset whose parts were changed
  const customOf = (d: FlagDef) => {
    const refined = defs.find((x) => x.presetOf === d.name && str(x.name));
    if (!refined) return undefined;
    const from = d.choices?.find((c) => c.value === (str(d.name) || applied[d.name] || d.fallback))?.label;
    return from ? `Tuỳ chỉnh (từ "${from}")` : "Tuỳ chỉnh";
  };

  const changed = more.filter((d) => values[d.name] !== undefined).map((d) => d.label ?? d.name);

  return (
    <div className="flex flex-col gap-3">
      {main.map((d) =>
        d.valued ? (
          <ChoiceField
            key={d.name}
            def={d}
            value={str(d.name)}
            applied={applied[d.name]}
            custom={customOf(d)}
            disabled={disabled}
            busy={busy}
            onChange={(v) => set(d.name, v)}
          />
        ) : (
          <Switch
            key={d.name}
            label={d.label ?? d.help[0].toUpperCase() + d.help.slice(1)}
            hint={d.hint}
            checked={values[d.name] === true}
            disabled={disabled}
            busy={busy}
            onChange={(on) => set(d.name, on)}
          />
        ),
      )}
      {note ? <p className="m-0 text-sm text-muted-foreground">{note}</p> : null}
      <SharedSwitches defs={shown} values={values} applied={applied} disabled={disabled} busy={busy} onChange={onChange} />
      {more.length ? (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-baseline gap-x-3">
            <Button variant="link" size="inline" aria-expanded={open} aria-controls={panel} onClick={() => setOpen(!open)}>
              Tuỳ chỉnh
              <ChevronDown className={cn("size-4 transition-transform", open ? "rotate-180" : "")} aria-hidden />
            </Button>
            <span className="text-sm text-muted-foreground">{changed.length ? `Đã đổi: ${changed.join(", ")}` : "kiểu cảnh, nền, hình minh hoạ"}</span>
          </div>
          {open ? (
            <div id={panel} className="flex flex-col gap-4 border-t border-border pt-4">
              {more.map((d) => {
                if (d.parts?.length) {
                  const { now, change, changed: differs } = partsOf(d);
                  return (
                    <div key={d.name} className="flex flex-col gap-3">
                      {d.hint ? <p className="m-0 text-sm text-muted-foreground">{d.hint}</p> : null}
                      <Parts parts={d.parts} now={now} changed={differs} disabled={disabled} busy={busy} onChange={change} />
                    </div>
                  );
                }
                if (d.valued) return <ChoiceField key={d.name} def={d} value={str(d.name)} applied={applied[d.name]} disabled={disabled} busy={busy} onChange={(v) => set(d.name, v)} />;
                return null;
              })}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
