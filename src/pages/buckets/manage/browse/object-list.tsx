import { Alert, Input, Loading, Table } from "react-daisyui";
import { useBrowseObjects } from "./hooks";
import { cn, dayjs, readableBytes } from "@/lib/utils";
import mime from "mime/lite";
import { Object } from "./types";
import { API_URL } from "@/lib/api";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CircleXIcon,
  FileArchive,
  FileIcon,
  FileType,
  Folder,
} from "lucide-react";
import { useBucketContext } from "../context";
import ObjectActions from "./object-actions";
import GotoTopButton from "@/components/ui/goto-top-btn";
import { useMemo, useState } from "react";

type Props = {
  prefix?: string;
  onPrefixChange?: (prefix: string) => void;
};

type SortKey = "name" | "size" | "lastModified";
type SortDir = "asc" | "desc";

const folderName = (prefix: string) =>
  prefix.substring(0, prefix.lastIndexOf("/")).split("/").pop() || prefix;

const ObjectList = ({ prefix, onPrefixChange }: Props) => {
  const { bucketName } = useBucketContext();
  const { data, error, isLoading } = useBrowseObjects(bucketName, {
    prefix,
    limit: 1000,
  });

  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("name");
  const [sortDir, setSortDir] = useState<SortDir>("asc");

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir(sortDir === "asc" ? "desc" : "asc");
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  };

  const { prefixes, objects } = useMemo(() => {
    const q = search.trim().toLowerCase();
    const dir = sortDir === "asc" ? 1 : -1;

    const filteredPrefixes = (data?.prefixes ?? []).filter((p) =>
      q ? folderName(p).toLowerCase().includes(q) : true
    );
    filteredPrefixes.sort(
      (a, b) => folderName(a).localeCompare(folderName(b)) * dir
    );

    const filteredObjects = (data?.objects ?? []).filter((o) =>
      q ? o.objectKey.toLowerCase().includes(q) : true
    );
    filteredObjects.sort((a, b) => {
      switch (sortKey) {
        case "size":
          return (a.size - b.size) * dir;
        case "lastModified":
          return (
            (new Date(a.lastModified).getTime() -
              new Date(b.lastModified).getTime()) *
            dir
          );
        case "name":
        default:
          return a.objectKey.localeCompare(b.objectKey) * dir;
      }
    });

    return { prefixes: filteredPrefixes, objects: filteredObjects };
  }, [data, search, sortKey, sortDir]);

  const onObjectClick = (object: Object) => {
    window.open(API_URL + object.url + "?view=1", "_blank");
  };

  const hasData = (data?.prefixes?.length ?? 0) + (data?.objects?.length ?? 0) > 0;
  const hasFiltered = prefixes.length + objects.length > 0;

  return (
    <div className="overflow-x-auto min-h-[400px]">
      {hasData && (
        <div className="px-2 pb-2">
          <Input
            size="sm"
            placeholder="Search in this folder..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full sm:max-w-xs"
          />
        </div>
      )}

      <Table>
        <Table.Head>
          <SortHeader
            label="Name"
            active={sortKey === "name"}
            dir={sortDir}
            onClick={() => toggleSort("name")}
          />
          <SortHeader
            label="Size"
            active={sortKey === "size"}
            dir={sortDir}
            onClick={() => toggleSort("size")}
          />
          <SortHeader
            label="Last Modified"
            active={sortKey === "lastModified"}
            dir={sortDir}
            onClick={() => toggleSort("lastModified")}
          />
        </Table.Head>

        <Table.Body>
          {isLoading ? (
            <tr>
              <td colSpan={3}>
                <div className="h-[320px] flex items-center justify-center">
                  <Loading />
                </div>
              </td>
            </tr>
          ) : error ? (
            <tr>
              <td colSpan={3}>
                <Alert status="error" icon={<CircleXIcon />}>
                  <span>{error.message}</span>
                </Alert>
              </td>
            </tr>
          ) : !hasData ? (
            <tr>
              <td className="text-center py-16" colSpan={3}>
                No objects
              </td>
            </tr>
          ) : !hasFiltered ? (
            <tr>
              <td className="text-center py-16" colSpan={3}>
                No matches for "{search}"
              </td>
            </tr>
          ) : null}

          {prefixes.map((prefix) => (
            <tr
              key={prefix}
              className="hover:bg-neutral/60 hover:text-neutral-content group"
            >
              <td
                className="cursor-pointer"
                role="button"
                onClick={() => onPrefixChange?.(prefix)}
              >
                <span className="flex items-center gap-2 font-normal">
                  <Folder size={20} className="text-primary" />
                  {folderName(prefix)}
                </span>
              </td>
              <td colSpan={2} />
              <ObjectActions object={{ objectKey: prefix, url: "" }} />
            </tr>
          ))}

          {objects.map((object, idx) => {
            const extIdx = object.objectKey.lastIndexOf(".");
            const filename =
              extIdx >= 0
                ? object.objectKey.substring(0, extIdx)
                : object.objectKey;
            const ext = extIdx >= 0 ? object.objectKey.substring(extIdx) : null;

            return (
              <tr
                key={object.objectKey}
                className="hover:bg-neutral/60 hover:text-neutral-content group"
              >
                <td
                  className="cursor-pointer"
                  role="button"
                  onClick={() => onObjectClick(object)}
                >
                  <span className="flex items-center font-normal w-full">
                    <FilePreview ext={ext?.substring(1)} object={object} />
                    <span className="truncate max-w-[40vw]">{filename}</span>
                    {ext && <span className="text-base-content/60">{ext}</span>}
                  </span>
                </td>
                <td className="whitespace-nowrap">
                  {readableBytes(object.size)}
                </td>
                <td className="whitespace-nowrap">
                  {dayjs(object.lastModified).fromNow()}
                </td>
                <ObjectActions
                  prefix={data?.prefix}
                  object={object}
                  end={idx >= objects.length - 2 && objects.length > 5}
                />
              </tr>
            );
          })}
        </Table.Body>
      </Table>

      <GotoTopButton />
    </div>
  );
};

type SortHeaderProps = {
  label: string;
  active: boolean;
  dir: SortDir;
  onClick: () => void;
};

const SortHeader = ({ label, active, dir, onClick }: SortHeaderProps) => {
  const Icon = !active ? ArrowUpDown : dir === "asc" ? ArrowUp : ArrowDown;
  return (
    <span
      role="button"
      onClick={onClick}
      className={cn(
        "cursor-pointer select-none inline-flex items-center gap-1",
        active && "text-primary"
      )}
    >
      {label}
      <Icon size={14} className="opacity-70" />
    </span>
  );
};

type FilePreviewProps = {
  ext?: string | null;
  object: Object;
};

const FilePreview = ({ ext, object }: FilePreviewProps) => {
  const type = mime.getType(ext || "")?.split("/")[0];
  let Icon = FileIcon;

  if (
    ["zip", "rar", "7z", "iso", "tar", "gz", "bz2", "xz"].includes(ext || "")
  ) {
    Icon = FileArchive;
  }

  if (type === "image") {
    const thumbnailSupport = ["jpg", "jpeg", "png", "gif"].includes(ext || "");
    return (
      <img
        src={API_URL + object.url + (thumbnailSupport ? "?thumb=1" : "?view=1")}
        alt={object.objectKey}
        className="size-5 object-cover overflow-hidden mr-2"
      />
    );
  }

  if (type === "text") {
    Icon = FileType;
  }

  return (
    <Icon
      size={20}
      className="text-base-content/60 group-hover:text-neutral-content/80 mr-2"
    />
  );
};

export default ObjectList;
