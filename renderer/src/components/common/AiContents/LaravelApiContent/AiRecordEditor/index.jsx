// renderer/src/components/common/AiContents/LaravelApiContent/AiRecordEditor/index.jsx
import PersonalRecordEditor from "./components/PersonalRecordEditor";
import ProfessionalSupportEditor from "./components/ProfessionalSupportEditor";

export const AiRecordEditor = {
  personal: {
    label: "個人",
    component: (props) => (
      <PersonalRecordEditor
        {...props}
        aiName="Laravel API"
        renderResultArea={props.renderLaravelApiResultArea}
        resultAreaLabel="Laravel API 返却値（個人）"
      />
    ),
  },
  professional1: {
    label: "専門的支援",
    component: (props) => (
      <ProfessionalSupportEditor
        {...props}
        aiName="Laravel API"
        renderResultArea={props.renderLaravelApiResultArea}
        resultAreaLabel="Laravel API 返却値（専門的支援）"
        showSupportCheck={true}
      />
    ),
  },
};
