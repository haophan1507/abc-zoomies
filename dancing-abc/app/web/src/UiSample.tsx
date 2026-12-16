// #/ui, only under `npm run app:dev`: every component of the kit (src/ui) in its states, for whoever moves a page
// to it. Tab through the page to see the focus ring; hover to see the pointer's look. Not in the built page.
import { useState } from "react";
import type { ReactNode } from "react";
import { BellIcon, MoreHorizontalIcon, PlusIcon, Trash2Icon } from "lucide-react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
  Badge,
  Button,
  buttonVariants,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Checkbox,
  ChoiceTile,
  ChoiceTileHint,
  ChoiceTileTitle,
  Details,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  EmptyState,
  Field,
  Input,
  Label,
  NativeSelect,
  Note,
  Problem,
  Progress,
  RichText,
  RadioGroup,
  RadioGroupItem,
  ScrollArea,
  Section,
  Segment,
  Segmented,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Separator,
  Skeleton,
  Stand,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
  TextLink,
  toast,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/ui";
import { Confirm } from "./ui";

function Group({ name, note, children }: { name: string; note?: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 border-t border-border py-8">
      <div>
        <h2 className="text-2xl font-semibold">{name}</h2>
        {note ? <p className="mt-1 text-muted-foreground">{note}</p> : null}
      </div>
      {children}
    </section>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className="w-36 text-sm text-muted-foreground">{label}</span>
      {children}
    </div>
  );
}

const VARIANTS = ["default", "outline", "secondary", "ghost", "destructive", "destructive-outline", "link"] as const;
const STAGES = [
  ["bg-stage-review", "cần soát"],
  ["bg-stage-ready", "chờ bản nháp"],
  ["bg-stage-draft", "có bản nháp"],
  ["bg-stage-final", "có bản đẹp"],
] as const;

const RICH_SAMPLE = [
  "Video này cần **làm lại bản nháp** vì *lời bài* đã được sửa sau lần làm trước.",
  "",
  "## Các bước",
  "1. Mở trang video.",
  "2. Bấm **Làm lại bản nháp**.",
  "- Câu 3 có `endSec` sai.",
  "  - mục con",
  "",
  "| Câu | Giờ | Lời |",
  "|---|---|---|",
  "| 1 | 0:06,9 | Zoom, zoom, A-B-C |",
  "| 2 | 0:15,5 | A, A, apple |",
  "",
  "Chữ lạ vẫn là chữ: <script>alert(1)</script> <img src=x onerror=alert(2)> [link lạ](https://example.com) và [Hàng đợi](#/queue).",
  "",
  "```json",
  '{ "letter": "A", "word": "apple", "endSec": 12.5 }',
  "```",
  "",
  "Khối mã chưa đóng **đậm chưa đóng",
  "```",
  "dòng mã đang viết dở " + "x".repeat(200),
].join("\n");

export default function UiSample() {
  const [asking, setAsking] = useState(false);
  const [name, setName] = useState("");
  const [checked, setChecked] = useState(true);
  const [menuCheck, setMenuCheck] = useState(true);
  const [quality, setQuality] = useState("draft");
  return (
    <main className="mx-auto max-w-[1160px] px-8 pt-9 pb-20">
      <h1 className="text-2xl leading-tight font-semibold">Bộ thành phần (src/ui)</h1>
      <p className="mt-2 max-w-3xl text-muted-foreground">
        Mọi thành phần ở các trạng thái. Bấm Tab để thấy viền khi chọn bằng bàn phím. Import từ &quot;@/ui&quot;; xem chú thích đầu
        src/ui/index.ts.
      </p>

      <Group name="Màu" note="Nền xám nhạt, một màu nhấn xanh ngọc đậm; đỏ = có vấn đề, xanh lá = xong, vàng = chú ý; bốn màu cột của bảng.">
        <div className="flex flex-wrap gap-3">
          {["bg-background", "bg-card", "bg-muted", "bg-accent", "bg-primary", "bg-primary-strong", "bg-destructive", "bg-destructive-soft", "bg-success", "bg-success-soft", "bg-warning", "bg-warning-soft"].map((c) => (
            <div key={c} className="flex flex-col items-center gap-1">
              <div className={`size-14 rounded-md border border-border ${c}`} />
              <code className="text-xs">{c}</code>
            </div>
          ))}
          {STAGES.map(([c, label]) => (
            <div key={c} className="flex flex-col items-center gap-1">
              <div className={`size-14 rounded-md ${c}`} />
              <code className="text-xs">{label}</code>
            </div>
          ))}
        </div>
      </Group>

      <Group name="Button" note="variant × trạng thái. busy = đang chạy (quay, không bấm được). Nút chỉ có biểu tượng phải có aria-label.">
        {VARIANTS.map((v) => (
          <Row key={v} label={v}>
            <Button variant={v}>Làm bản nháp</Button>
            <Button variant={v} disabled>
              Không bấm được
            </Button>
            <Button variant={v} busy>
              Đang lưu
            </Button>
          </Row>
        ))}
        <Row label="size">
          <Button size="xs">xs</Button>
          <Button size="sm">sm</Button>
          <Button>default</Button>
          <Button size="lg">lg</Button>
          <Button variant="link" size="inline">
            inline
          </Button>
        </Row>
        <Row label="biểu tượng">
          <Button>
            <PlusIcon /> Video mới
          </Button>
          <Button size="icon" variant="outline" aria-label="Thêm">
            <PlusIcon />
          </Button>
          <Button size="icon-sm" variant="ghost" aria-label="Xoá">
            <Trash2Icon />
          </Button>
        </Row>
        <Row label="asChild (liên kết)">
          <Button asChild>
            <a href="#/ui">Một liên kết trông như nút</a>
          </Button>
          <a className={buttonVariants({ variant: "outline" })} href="#/ui">
            buttonVariants
          </a>
        </Row>
      </Group>

      <Group name="Badge">
        <Row label="variant">
          <Badge>mặc định</Badge>
          <Badge variant="secondary">secondary</Badge>
          <Badge variant="success">hợp với bài</Badge>
          <Badge variant="destructive">lỗi</Badge>
          <Badge variant="outline">outline</Badge>
        </Row>
        <Row label="việc (hàng đợi)">
          <Badge variant="muted">đang chờ</Badge>
          <Badge variant="accent">đang làm</Badge>
          <Badge variant="success">xong</Badge>
          <Badge variant="destructive">lỗi</Badge>
          <Badge variant="muted">đã huỷ</Badge>
          <Badge variant="destructive">bị ngắt</Badge>
        </Row>
      </Group>

      <Group name="Card">
        <div className="grid grid-cols-2 gap-5">
          <Card>
            <CardHeader>
              <CardTitle>Tiêu đề thẻ</CardTitle>
              <CardDescription>Một dòng giải thích ngắn.</CardDescription>
              <CardAction>
                <Badge variant="success">xong</Badge>
              </CardAction>
            </CardHeader>
            <CardContent>Nội dung của thẻ.</CardContent>
            <CardFooter>
              <Button>Làm tiếp</Button>
              <Button variant="outline">Thôi</Button>
            </CardFooter>
          </Card>
          <Card size="sm">
            <CardHeader>
              <CardTitle>Thẻ nhỏ (size=&quot;sm&quot;)</CardTitle>
            </CardHeader>
            <CardContent>
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-24 w-full" />
            </CardContent>
          </Card>
        </div>
      </Group>

      <Group name="Field, Input, Textarea, Label" note="Field nối nhãn, gợi ý và lỗi với ô (cho trình đọc màn hình). Lỗi: error=…">
        <div className="grid grid-cols-2 gap-6">
          <Field label="Tên bài" hint="Tối đa 60 chữ.">
            <Input value={name} placeholder="Ví dụ: Zoomies Theme" onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Tên bài (lỗi)" error="Tên này đã có. Đặt tên khác.">
            <Input defaultValue="Zoomies Theme" />
          </Field>
          <Field label="Không sửa được">
            <Input defaultValue="đang lưu…" disabled />
          </Field>
          <Field label="Lời bài" hint="Mỗi câu một dòng.">
            <Textarea placeholder="A is for apple…" />
          </Field>
          <Field label="Kiểu dàn cảnh (Select trong Field: truyền hàm)">
            {(control) => (
              <Select defaultValue="auto">
                <SelectTrigger {...control} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="auto">Mặc định</SelectItem>
                  <SelectItem value="classic">Cổ điển</SelectItem>
                  <SelectItem value="mix">Pha trộn</SelectItem>
                  <SelectItem value="off" disabled>
                    Chưa có
                  </SelectItem>
                </SelectContent>
              </Select>
            )}
          </Field>
          <Field label="Kiểu dàn cảnh (NativeSelect)" hint="Danh sách của trình duyệt: các lựa chọn nằm trong chữ của trang.">
            <NativeSelect className="w-full" defaultValue="">
              <option value="">Mặc định</option>
              <option value="classic">Cổ điển</option>
              <option value="mix">Pha trộn</option>
            </NativeSelect>
          </Field>
          <div className="flex flex-wrap gap-2.5">
            <Field size="sm" label="Chữ (size sm)">
              <NativeSelect size="sm" defaultValue="A">
                <option value="A">A</option>
                <option value="B">B</option>
              </NativeSelect>
            </Field>
            <Field size="sm" label="Từ">
              <Input className="h-10 w-[140px] px-2.5" defaultValue="apple" />
            </Field>
            <Field size="sm" label="Đang lưu (aria-disabled)">
              <NativeSelect size="sm" aria-disabled defaultValue="A">
                <option value="A">giữ tiêu điểm</option>
              </NativeSelect>
            </Field>
          </div>
          <Field label="Select lỗi / tắt" error="Chọn một kiểu.">
            {(control) => (
              <div className="flex gap-3">
                <Select>
                  <SelectTrigger {...control}>
                    <SelectValue placeholder="Chọn…" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="a">Một</SelectItem>
                  </SelectContent>
                </Select>
                <Select disabled>
                  <SelectTrigger aria-label="Tắt">
                    <SelectValue placeholder="Không chọn được" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="a">Một</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
          </Field>
        </div>
      </Group>

      <Group name="Checkbox, RadioGroup">
        <Row label="Checkbox">
          <div className="flex items-center gap-2">
            <Checkbox id="s-c1" checked={checked} onCheckedChange={(v) => setChecked(v === true)} />
            <Label htmlFor="s-c1">Cho làm bản đẹp dù bài không hát đủ 26 chữ</Label>
          </div>
          <div className="flex items-center gap-2">
            <Checkbox id="s-c2" disabled />
            <Label htmlFor="s-c2">tắt</Label>
          </div>
          <div className="flex items-center gap-2">
            <Checkbox id="s-c3" aria-invalid />
            <Label htmlFor="s-c3">lỗi</Label>
          </div>
        </Row>
        <Row label="RadioGroup">
          <RadioGroup value={quality} onValueChange={setQuality} className="flex w-auto gap-6" aria-label="Chất lượng">
            {[
              ["draft", "Bản nháp"],
              ["final", "Bản đẹp (1080p)"],
              ["web", "Đăng lên YouTube (tắt)"],
            ].map(([v, label]) => (
              <div key={v} className="flex items-center gap-2">
                <RadioGroupItem id={`s-r-${v}`} value={v} disabled={v === "web"} />
                <Label htmlFor={`s-r-${v}`}>{label}</Label>
              </div>
            ))}
          </RadioGroup>
        </Row>
      </Group>

      <Group name="Tabs">
        <Tabs defaultValue="all">
          <TabsList>
            <TabsTrigger value="all">Tất cả</TabsTrigger>
            <TabsTrigger value="todo">Chỉ câu cần xem (1)</TabsTrigger>
            <TabsTrigger value="off" disabled>
              Tắt
            </TabsTrigger>
          </TabsList>
          <TabsContent value="all">Mọi câu của bài.</TabsContent>
          <TabsContent value="todo">Chỉ những câu máy đoán.</TabsContent>
        </Tabs>
        <Tabs defaultValue="a">
          <TabsList variant="line">
            <TabsTrigger value="a">variant=&quot;line&quot;</TabsTrigger>
            <TabsTrigger value="b">Thứ hai</TabsTrigger>
          </TabsList>
        </Tabs>
      </Group>

      <Group name="Dialog, AlertDialog, Confirm" note="AlertDialog cho việc không hoàn tác được (không dùng window.confirm). Confirm (app/web/src/ui.tsx) là AlertDialog với tên và tham số cũ. Esc = thôi; tiêu điểm quay về nút đã mở.">
        <Row label="mở">
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="outline">Dialog</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Một hộp thoại</DialogTitle>
                <DialogDescription>Nội dung bất kỳ, đóng bằng Esc, nút X hay nút dưới.</DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <DialogClose asChild>
                  <Button variant="outline">Đóng</Button>
                </DialogClose>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive-outline">AlertDialog</Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Xoá video này trên máy?</AlertDialogTitle>
                <AlertDialogDescription>Video này sẽ bị bỏ khỏi bảng. Bài hát vẫn còn.</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Thôi</AlertDialogCancel>
                <Button variant="destructive">Xoá video</Button>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
          <Button variant="outline" onClick={() => setAsking(true)}>
            Confirm
          </Button>
          <Confirm open={asking} title="Xoá 3 bản nháp?" yes="Xoá bản nháp" onYes={() => setAsking(false)} onNo={() => setAsking(false)}>
            <p>Máy sẽ có thêm 120 MB trống. Bản nháp đã xoá không lấy lại được.</p>
          </Confirm>
        </Row>
      </Group>

      <Group name="Progress" note="value 0..100; không có value = chạy mà không có con số.">
        <div className="flex max-w-xl flex-col gap-3">
          <Progress value={0} aria-label="0%" />
          <Progress value={42} aria-label="42%" />
          <Progress value={100} aria-label="100%" />
          <Progress aria-label="chưa biết bao lâu" />
        </div>
      </Group>

      <Group name="Tooltip, DropdownMenu">
        <Row label="Tooltip">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button size="icon" variant="outline" aria-label="Thông báo">
                <BellIcon />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Hiện khi trỏ chuột hay khi chọn bằng Tab</TooltipContent>
          </Tooltip>
        </Row>
        <Row label="DropdownMenu">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="icon" variant="outline" aria-label="Thêm việc">
                <MoreHorizontalIcon />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-64">
              <DropdownMenuLabel>Video</DropdownMenuLabel>
              <DropdownMenuItem>Xem thử</DropdownMenuItem>
              <DropdownMenuItem disabled>Đăng lên YouTube</DropdownMenuItem>
              <DropdownMenuCheckboxItem checked={menuCheck} onCheckedChange={setMenuCheck}>
                Cho làm bản đẹp
              </DropdownMenuCheckboxItem>
              <DropdownMenuSeparator />
              <DropdownMenuRadioGroup value={quality} onValueChange={setQuality}>
                <DropdownMenuRadioItem value="draft">Bản nháp</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="final">Bản đẹp (1080p)</DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive">Xoá video trên máy</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </Row>
      </Group>

      <Group name="Separator, ScrollArea, Skeleton">
        <div className="flex items-center gap-4">
          <span>Trái</span>
          <Separator orientation="vertical" className="h-6" />
          <span>Phải</span>
        </div>
        <Separator />
        <ScrollArea className="h-48 w-80 rounded-md border border-border bg-card">
          <ol className="p-4">
            {Array.from({ length: 30 }, (_, i) => (
              <li key={i} className="py-1">
                Câu {i + 1}
              </li>
            ))}
          </ol>
        </ScrollArea>
        <div className="flex items-center gap-3">
          <Skeleton className="size-12 rounded-full" />
          <div className="flex flex-col gap-2">
            <Skeleton className="h-4 w-60" />
            <Skeleton className="h-4 w-40" />
          </div>
        </div>
      </Group>

      <Group name="Toast" note="Thông báo ngắn ở trên cùng. Các trang gọi qua notify.ts (say, sayQueued, sayProblem, notify), không gọi thẳng.">
        <Row label="toast()">
          <Button variant="outline" onClick={() => toast("Đã lưu.")}>
            toast
          </Button>
          <Button variant="outline" onClick={() => toast.success("Xong: Zoomies Theme", { description: "Video đã sẵn sàng để xem." })}>
            success
          </Button>
          <Button variant="outline" onClick={() => toast.error("Lỗi: Zoomies Theme", { description: "Mở hàng đợi để xem chuyện gì xảy ra." })}>
            error
          </Button>
          <Button variant="outline" onClick={() => toast.loading("Đang lưu…", { duration: 2000 })}>
            loading
          </Button>
        </Row>
      </Group>

      <Group name="Section, Note" note="Một phần của trang trong hộp trắng: tên, nút bên cạnh, nội dung. size sm cho cột bên. Note: một dòng nói việc vừa làm.">
        <div className="grid grid-cols-[minmax(0,1fr)_320px] items-start gap-6">
          <Section title="Phiên bản" action={<Button variant="outline">Kiểm tra lại</Button>}>
            <p className="m-0 text-muted-foreground">Bản abc1234, ngày 14 tháng 12, 2026.</p>
            <div>
              <Button variant="outline">Cập nhật ứng dụng</Button>
            </div>
            <Note ok>Ứng dụng đang là bản mới nhất.</Note>
            <Note>Studio đã đang chạy rồi.</Note>
          </Section>
          <Section size="sm" title="Làm tiếp">
            <Button variant="outline" className="w-full">
              Xem thử
            </Button>
            <Button className="w-full">Làm bản nháp</Button>
          </Section>
        </div>
      </Group>

      <Group name="Segmented, ChoiceTile" note="Chọn bằng cách bấm: nút có aria-pressed. ChoiceTile busy = đang lưu: giữ tiêu điểm, không nhận bấm.">
        <Row label="Segmented">
          <Segmented label="Bài hát">
            <Segment pressed>Bài mới</Segment>
            <Segment pressed={false}>Bài đã có</Segment>
          </Segmented>
        </Row>
        <div className="grid grid-cols-3 gap-3">
          <ChoiceTile pressed={false}>
            <ChoiceTileTitle>Máy yếu</ChoiceTileTitle>
            <ChoiceTileHint>2 luồng</ChoiceTileHint>
          </ChoiceTile>
          <ChoiceTile pressed>
            <ChoiceTileTitle>Vừa</ChoiceTileTitle>
            <ChoiceTileHint>4 luồng</ChoiceTileHint>
          </ChoiceTile>
          <ChoiceTile pressed={false} busy>
            <ChoiceTileTitle>Mạnh (busy)</ChoiceTileTitle>
            <ChoiceTileHint>6 luồng</ChoiceTileHint>
          </ChoiceTile>
        </div>
      </Group>

      <Group name="Stand, TextLink" note="Khung tối 16:9 của video (asChild cho thẻ video); liên kết trong một dòng chữ.">
        <div className="grid grid-cols-2 gap-6">
          <Stand>
            <p>Chưa có bản nào để xem.</p>
          </Stand>
          <p className="text-muted-foreground">
            Máy này chưa có Claude Code: xem cách sửa ở <TextLink href="#/settings">Cài đặt</TextLink>.
          </p>
        </div>
      </Group>

      <Group name="Problem, Details" note="Mỗi lỗi: chuyện gì xảy ra + làm gì tiếp; chữ kỹ thuật chỉ sau “chi tiết”.">
        <Problem what="Không đọc được bài." next="Chọn lại file nhạc rồi thử lần nữa." />
        <Problem
          what="Render bị lỗi."
          next="Bấm Chạy lại. Nếu vẫn lỗi, mở chi tiết và nhờ Claude xem."
          action={<Button size="sm">Chạy lại</Button>}
          detail={"Error: ffmpeg exited with code 1\n    at render (scripts/render.mjs:120:11)"}
        />
        <Problem what="Bài này còn chỗ cần xem lại" next="Bấm &quot;Soát lời&quot; để sửa.">
          <ul className="mt-1 mb-1.5 list-disc pl-4">
            <li>Bài chưa có câu cho chữ N, O, P.</li>
            <li>Câu 3 quá ngắn.</li>
          </ul>
        </Problem>
        <Details text="Một đoạn nhật ký dài…" />
      </Group>

      <Group name="RichText" note="Chữ Claude viết: đoạn, gạch đầu dòng, đậm, mã, bảng. Không bao giờ là HTML; link không bấm được trừ trang của ứng dụng (#/…). Chữ đang viết dở (``` hay ** chưa đóng) không làm vỡ khung.">
        <div className="max-w-[760px] rounded-lg bg-card p-6">
          <RichText text={RICH_SAMPLE} />
        </div>
      </Group>

      <Group name="EmptyState">
        <Card>
          <EmptyState mark="🎬" title="Chưa có video nào trên máy này." big action={<Button>Làm video mới</Button>}>
            Bắt đầu bằng một bài hát: file nhạc của bạn hay một bài đã có.
          </EmptyState>
        </Card>
        <Card>
          <EmptyState title="Máy đang rảnh." />
        </Card>
      </Group>
    </main>
  );
}
