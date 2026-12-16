/* The page's components (shadcn/ui on Radix, styled with Tailwind in the app's colours). Import them only from here:
     import { Button, Card, Problem } from "@/ui";
   from app/web/src and from src/formats/<format>/review alike. Nothing in src/ui imports from app/ or src/formats/,
   and the video code (src/Root.tsx and what it reaches) never imports src/ui. Every component is shown in its states
   on the sample page #/ui (npm run app:dev only). Layout and spacing are Tailwind classes in the page itself; there
   is no other stylesheet (src/ui/theme.css holds the colours and the few rules for the whole page).

   Button          a button: variant default (orange, the main step) | outline | secondary | ghost | destructive (soft red) |
                   destructive-outline | link; size default (44px) | sm | lg | xs | inline | icon*; busy; asChild for a link
   buttonVariants  the Button's classes, for an element that only looks like one
   Card            a white box: CardHeader (CardTitle, CardDescription, CardAction), CardContent, CardFooter
   Badge           a small label: variant default | secondary | success | destructive | muted | accent | outline |
                   ghost | link (a job's state: waiting/cancelled muted, running accent, done success, failed destructive)
   Input           a one-line text box
   Textarea        a text box of several lines
   Label           a control's name (Field puts one in for you)
   NativeSelect    the browser's own list in the kit's look (size default | sm): its choices stay in the page's text
   Select          a list to choose one from, as a menu: SelectTrigger (SelectValue), SelectContent, SelectItem…
   Checkbox        a tick box (checked, onCheckedChange)
   RadioGroup      one choice of a few: RadioGroupItem
   Tabs            panels behind tabs: TabsList (TabsTrigger), TabsContent
   Dialog          a box over the page: DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter…
   AlertDialog     asks before what cannot be undone (not window.confirm): AlertDialogContent, AlertDialogCancel…
   Progress        a bar: value 0..100, or none while the length is not known
   Tooltip         a hint on hover and focus: TooltipTrigger, TooltipContent (TooltipProvider is in the app's frame)
   Skeleton        a grey block standing in for what is loading
   Separator       a thin line between parts
   ScrollArea      a box that scrolls on its own, with a thin bar: ScrollBar
   DropdownMenu    a menu from a button: DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem…
   Toaster, toast  short notices over the page: toast("…"); the Toaster is in the app's frame
   Problem         what happened + what to do next, with action and "chi tiết" (detail)
   Details         "chi tiết": a technical text, hidden until asked for
   EmptyState      nothing here yet: mark, title, hint, action
   Field           label + control + hint + error, tied together for screen readers (size sm: a dense row's field)
   Section         a part of the page in a white box: title, a button beside it, content (size sm: a side column's)
   Note            the line under an action saying what it did (ok = green)
   Segmented       buttons side by side, one pressed: Segment (pressed)
   ChoiceTile      a choice as a tile in a grid (pressed, busy): ChoiceTileTitle, ChoiceTileHint
   Stand           the dark 16:9 frame of a video, or what it says while there is none (asChild for the <video>)
   TextLink        a link inside a line of text
   RichText        Claude's answer as written (paragraphs, lists, bold, code, tables), safely: never HTML, links shown
                   not followed except the app's own #/… pages; fine while the text is still being written
   cn              joins class names, later Tailwind classes winning */

export { cn } from "cn";
export { toast } from "sonner";

export {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogOverlay,
  AlertDialogPortal,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "./components/alert-dialog";
export { Badge, badgeVariants } from "./components/badge";
export { Button, buttonVariants } from "./components/button";
export { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "./components/card";
export { Checkbox } from "./components/checkbox";
export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
} from "./components/dialog";
export {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuPortal,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "./components/dropdown-menu";
export { Input } from "./components/input";
export { Label } from "./components/label";
export { NativeSelect } from "./components/native-select";
export { Progress } from "./components/progress";
export { RadioGroup, RadioGroupItem } from "./components/radio-group";
export { ScrollArea, ScrollBar } from "./components/scroll-area";
export {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectScrollDownButton,
  SelectScrollUpButton,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "./components/select";
export { Separator } from "./components/separator";
export { Skeleton } from "./components/skeleton";
export { Toaster } from "./components/sonner";
export { Tabs, TabsContent, TabsList, TabsTrigger, tabsListVariants } from "./components/tabs";
export { Textarea } from "./components/textarea";
export { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "./components/tooltip";

export { ChoiceTile, ChoiceTileHint, ChoiceTileTitle, Segment, Segmented } from "./choice";
export { EmptyState } from "./empty-state";
export { Field } from "./field";
export type { FieldControl } from "./field";
export { Details, Problem } from "./problem";
export { Note, Section } from "./section";
export { Stand } from "./stand";
export { TextLink } from "./text-link";
export { RichText } from "./rich-text";
