import { useState, useRef, useEffect } from "react";

export interface ProjectHeaderTitleProps {
  projectName: string;
  onProjectNameChange?: ((name: string) => void) | undefined;
  onSaveAs?: (() => void) | undefined;
  classNamePrefix?: "astronia-design" | "astronia-explore" | undefined;
}

export function ProjectHeaderTitle({
  projectName,
  onProjectNameChange,
  onSaveAs,
  classNamePrefix = "astronia-design",
}: ProjectHeaderTitleProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [tempName, setTempName] = useState(projectName);
  const inputRef = useRef<HTMLInputElement>(null);

  // Synchronize when external projectName changes while not editing
  useEffect(() => {
    if (!isEditing) {
      setTempName(projectName);
    }
  }, [projectName, isEditing]);

  // Focus and select input text when entering edit mode
  useEffect(() => {
    if (isEditing) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [isEditing]);

  const handleCommit = () => {
    const trimmed = tempName.trim();
    if (trimmed && trimmed !== projectName) {
      onProjectNameChange?.(trimmed);
    } else {
      setTempName(projectName);
    }
    setIsEditing(false);
  };

  const handleCancel = () => {
    setTempName(projectName);
    setIsEditing(false);
  };

  const nameClass = `${classNamePrefix}-proj-name`;

  return (
    <div className="astronia-proj-header-group">
      {isEditing ? (
        <div className="astronia-proj-rename-box">
          <input
            ref={inputRef}
            type="text"
            value={tempName}
            onChange={(e) => setTempName(e.target.value)}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === "Enter") handleCommit();
              else if (e.key === "Escape") handleCancel();
            }}
            onKeyUp={(e) => e.stopPropagation()}
            onKeyPress={(e) => e.stopPropagation()}
            onBlur={handleCommit}
            className="astronia-proj-rename-input"
            maxLength={60}
          />
        </div>
      ) : (
        <div
          className="astronia-proj-name-wrap"
          onClick={() => setIsEditing(true)}
        >
          {/* Pencil icon button on the left of project name */}
          <button
            type="button"
            className="astronia-proj-pencil-btn"
            onClick={(e) => {
              e.stopPropagation();
              setIsEditing(true);
            }}
            aria-label="Rename Project"
          >
            <svg
              width="13"
              height="13"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
              <path d="m15 5 4 4" />
            </svg>
          </button>
          <span className={nameClass}>{projectName || "Untitled Project"}</span>
        </div>
      )}

      {/* Save As button directly saving to system */}
      {onSaveAs && (
        <button
          type="button"
          className="astronia-save-as-btn"
          onClick={onSaveAs}
          aria-label="Save project directly to your computer as .astronia file"
        >
          <svg
            width="13"
            height="13"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
            <polyline points="17 21 17 13 7 13 7 21" />
            <polyline points="7 3 7 8 15 8" />
          </svg>
          <span>Save As</span>
        </button>
      )}
    </div>
  );
}

export default ProjectHeaderTitle;
