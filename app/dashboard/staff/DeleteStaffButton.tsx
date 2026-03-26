"use client";

import { deleteStaffAction } from "../../actions/staff";

interface Props {
  staffId: string;
  displayName: string;
}

export default function DeleteStaffButton({ staffId, displayName }: Props) {
  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    if (!confirm(`Hapus staff ${displayName}?`)) {
      e.preventDefault();
    }
  }

  return (
    <form action={deleteStaffAction} onSubmit={handleSubmit}>
      <input type="hidden" name="staffId" value={staffId} />
      <button
        type="submit"
        className="text-red-500 hover:text-red-700 text-xs font-medium underline"
      >
        Hapus
      </button>
    </form>
  );
}
