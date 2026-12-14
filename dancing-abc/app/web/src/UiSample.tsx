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
  Problem,
  Progress,
  RadioGroup,
  RadioGroupItem,
  ScrollArea,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Separator,
  Skeleton,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
  toast,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/ui";
import { Confirm } from "./ui";

function Section({ name, note, children }: { name: string; note?: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 border-t border-border py-8">
      <div>
        <h2 className="text-2xl font-bold">{name}</h2>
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

export default function UiSample() {
  const [asking, setAsking] = useState(false);
  const [name, setName] = useState("");
  const [checked, setChecked] = useState(true);
  const [menuCheck, setMenuCheck] = useState(true);
  const [quality, setQuality] = useState("draft");
  return (
    <main data-ui className="mx-auto max-w-[1160px] px-8 pt-9 pb-20">
      <h1 className="text-[30px] leading-tight font-bold">Bộ thành phần (src/ui)</h1>
      <p className="mt-2 max-w-3xl text-muted-foreground">
        Mọi thành phần ở các trạng thái. Bấm Tab để thấy viền khi chọn bằng bàn phím. Import từ &quot;@/ui&quot;; xem chú thích đầu
        src/ui/index.ts.
      </p>

      <Section name="Màu" note="Nền kem, nhấn cam, đỏ = có vấn đề, xanh = xong; bốn màu cột của bảng.">
        <div className="flex flex-wrap gap-3">
          {["bg-background", "bg-card", "bg-muted", "bg-accent", "bg-primary", "bg-primary-strong", "bg-destructive", "bg-destructive-soft", "bg-success", "bg-success-soft"].map((c) => (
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
      </Section>

      <Section name="Button" note="variant × trạng thái. busy = đang chạy (quay, không bấm được). Nút chỉ có biểu tượng phải có aria-label.">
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
      </Section>

      <Section name="Badge">
        <Row label="variant">
          <Badge>mặc định</Badge>
          <Badge variant="secondary">secondary</Badge>
          <Badge variant="success">hợp với bài</Badge>
          <Badge variant="destructive">lỗi</Badge>
          <Badge variant="outline">outline</Badge>
        </Row>
      </Section>

      <Section name="Card">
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
      </Section>

      <Section name="Field, Input, Textarea, Label" note="Field nối nhãn, gợi ý và lỗi với ô (cho trình đọc màn hình). Lỗi: error=…">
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
                  <SelectItem value="auto">Theo mặc định của bài</SelectItem>
                  <SelectItem value="classic">Cổ điển</SelectItem>
                  <SelectItem value="mix">Pha trộn</SelectItem>
                  <SelectItem value="off" disabled>
                    Chưa có
                  </SelectItem>
                </SelectContent>
              </Select>
            )}
          </Field>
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
      </Section>

      <Section name="Checkbox, RadioGroup">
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
      </Section>

      <Section name="Tabs">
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
      </Section>

      <Section name="Dialog, AlertDialog, Confirm" note="AlertDialog cho việc không hoàn tác được (không dùng window.confirm). Confirm (app/web/src/ui.tsx) là AlertDialog với tên và tham số cũ. Esc = thôi; tiêu điểm quay về nút đã mở.">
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
      </Section>

      <Section name="Progress" note="value 0..100; không có value = chạy mà không có con số.">
        <div className="flex max-w-xl flex-col gap-3">
          <Progress value={0} aria-label="0%" />
          <Progress value={42} aria-label="42%" />
          <Progress value={100} aria-label="100%" />
          <Progress aria-label="chưa biết bao lâu" />
        </div>
      </Section>

      <Section name="Tooltip, DropdownMenu">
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
      </Section>

      <Section name="Separator, ScrollArea, Skeleton">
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
      </Section>

      <Section name="Toast" note="Thông báo ngắn ở góc; chưa trang nào dùng (kết quả vẫn hiện ngay trên trang).">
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
      </Section>

      <Section name="Problem, Details" note="Mỗi lỗi: chuyện gì xảy ra + làm gì tiếp; chữ kỹ thuật chỉ sau “chi tiết”.">
        <Problem what="Không đọc được bài." next="Chọn lại file nhạc rồi thử lần nữa." />
        <Problem
          what="Render bị lỗi."
          next="Bấm Chạy lại. Nếu vẫn lỗi, mở chi tiết và nhờ Claude xem."
          action={<Button size="sm">Chạy lại</Button>}
          detail={"Error: ffmpeg exited with code 1\n    at render (scripts/render.mjs:120:11)"}
        />
        <Details text="Một đoạn nhật ký dài…" />
      </Section>

      <Section name="EmptyState">
        <Card>
          <EmptyState mark="🎬" title="Chưa có video nào trên máy này." big action={<Button>Làm video mới</Button>}>
            Bắt đầu bằng một bài hát: file nhạc của bạn hay một bài đã có.
          </EmptyState>
        </Card>
        <Card>
          <EmptyState title="Máy đang rảnh." />
        </Card>
      </Section>
    </main>
  );
}
