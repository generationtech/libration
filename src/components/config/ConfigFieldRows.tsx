/*
 * Libration
 * Copyright (C) 2026 Ken McDonald
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published
 * by the Free Software Foundation, version 3.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.
 */

/**
 * Labelled Config rows for single-value controls. A row without `onChange` is read-only.
 */

import type { ReactElement, ReactNode } from "react";
import { ConfigControlRow } from "./ConfigControlRow";

type FieldRowProps = {
  label: string;
  /** Accessible name when it differs from the visible label. */
  ariaLabel?: string;
  title?: string;
  disabled?: boolean;
};

export function ConfigCheckboxRow(
  props: FieldRowProps & { checked: boolean; onChange?: (checked: boolean) => void },
): ReactElement {
  const { label, ariaLabel = label, title, disabled = false, checked, onChange } = props;
  const editable = onChange !== undefined && !disabled;
  return (
    <ConfigControlRow label={label}>
      <input
        type="checkbox"
        className="config-input config-input--checkbox"
        checked={checked}
        readOnly={!onChange}
        disabled={!editable}
        tabIndex={editable ? 0 : -1}
        aria-label={ariaLabel}
        title={title}
        onChange={onChange && ((e) => onChange(e.currentTarget.checked))}
      />
    </ConfigControlRow>
  );
}

export function ConfigSelectRow<T extends string>(
  props: FieldRowProps & {
    value: T;
    options: readonly { value: T; label: string; title?: string }[];
    onChange?: (value: T) => void;
  },
): ReactElement {
  const { label, ariaLabel = label, title, disabled = false, value, options, onChange } = props;
  return (
    <ConfigControlRow label={label}>
      <select
        className="config-input"
        value={value}
        disabled={!onChange || disabled}
        aria-label={ariaLabel}
        title={title}
        onChange={onChange && ((e) => onChange(e.currentTarget.value as T))}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value} title={o.title}>
            {o.label}
          </option>
        ))}
      </select>
    </ConfigControlRow>
  );
}

export function ConfigColorRow(
  props: FieldRowProps & { value: string; onChange?: (color: string) => void },
): ReactElement {
  const { label, ariaLabel = label, title, disabled = false, value, onChange } = props;
  return (
    <ConfigControlRow label={label}>
      <input
        type="color"
        className="config-input"
        disabled={!onChange || disabled}
        aria-label={ariaLabel}
        title={title}
        value={value}
        onChange={onChange && ((e) => onChange(e.currentTarget.value))}
      />
    </ConfigControlRow>
  );
}

/** A slider with a number box beside it. Typed values are held to `min`–`max`. */
export function ConfigRangeRow(
  props: FieldRowProps & {
    /** Visible caption of the number box, normally naming the range. */
    valueLabel: string;
    valueAriaLabel: string;
    min: number;
    max: number;
    step: number;
    value: number;
    /** Used when the typed text is not a number. */
    fallback: number;
    onChange?: (value: number) => void;
    children?: ReactNode;
  },
): ReactElement {
  const { label, ariaLabel = label, title, disabled = false, value, min, max, step } = props;
  const { valueLabel, valueAriaLabel, fallback, onChange, children } = props;
  const commit =
    onChange &&
    ((text: string) => {
      const n = Number(text);
      onChange(Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback);
    });
  const shared = {
    className: "config-input",
    min,
    max,
    step,
    disabled: !onChange || disabled,
    value,
    onChange: commit && ((e: { currentTarget: HTMLInputElement }) => commit(e.currentTarget.value)),
  };
  return (
    <ConfigControlRow label={label}>
      <div className="config-tab-stack" style={{ gap: "0.35rem" }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "0.5rem",
            flexWrap: "wrap",
            width: "100%",
          }}
        >
          <input
            {...shared}
            type="range"
            style={{ flex: "1 1 7rem", minWidth: "6rem" }}
            aria-label={ariaLabel}
            title={title}
          />
          <label
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.35rem",
              margin: 0,
              fontSize: "0.85rem",
            }}
          >
            <span>{valueLabel}</span>
            <input
              {...shared}
              type="number"
              style={{ width: "4.25rem" }}
              aria-label={valueAriaLabel}
            />
          </label>
        </div>
        {children}
      </div>
    </ConfigControlRow>
  );
}

export function ConfigButtonRow(props: {
  label: string;
  title?: string;
  text: string;
  onClick?: () => void;
}): ReactElement {
  return (
    <ConfigControlRow label={props.label}>
      <button
        type="button"
        className="config-input"
        disabled={!props.onClick}
        title={props.title}
        onClick={props.onClick}
      >
        {props.text}
      </button>
    </ConfigControlRow>
  );
}

/** Options for one-word ids, labelled with the id capitalized. */
export function capitalizedOptions<T extends string>(
  ids: readonly T[],
): { value: T; label: string }[] {
  return ids.map((id) => ({ value: id, label: id[0]!.toUpperCase() + id.slice(1) }));
}
