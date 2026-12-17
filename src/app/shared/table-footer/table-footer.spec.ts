import { provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TableFooter } from './table-footer';

describe('TableFooter', () => {
  const setup = async (page: number, total: number, pageSize = 6) => {
    await TestBed.configureTestingModule({ imports: [TableFooter], providers: [provideZonelessChangeDetection()] }).compileComponents();
    const fixture = TestBed.createComponent(TableFooter);
    fixture.componentRef.setInput('page', page);
    fixture.componentRef.setInput('total', total);
    fixture.componentRef.setInput('pageSize', pageSize);
    await fixture.whenStable();
    return fixture;
  };

  const button = (fixture: ComponentFixture<TableFooter>, label: string) =>
    fixture.nativeElement.querySelector(`button[aria-label="${label}"]`) as HTMLButtonElement;

  it('describes the visible slice of the table', async () => {
    const fixture = await setup(1, 19);
    expect(fixture.nativeElement.textContent).toContain('Showing 1\u20136 of 19 records');
    expect([...fixture.nativeElement.querySelectorAll('.pager .page')].map((el: HTMLElement) => el.textContent?.trim())).toEqual(['1', '2', '3', '4']);
    expect(fixture.nativeElement.querySelector('[aria-current="page"]').textContent).toContain('1');
    expect(button(fixture, 'Previous page').disabled).toBeTrue();
    expect(button(fixture, 'Next page').disabled).toBeFalse();
  });

  it('disables both arrows on the last page', async () => {
    const fixture = await setup(4, 19);
    expect(fixture.nativeElement.textContent).toContain('Showing 19\u201319 of 19 records');
    expect(button(fixture, 'Previous page').disabled).toBeFalse();
    expect(button(fixture, 'Next page').disabled).toBeTrue();
  });

  it('emits the neighbouring page number', async () => {
    const fixture = await setup(2, 19);
    const emitted: number[] = [];
    fixture.componentInstance.pageChange.subscribe(value => emitted.push(value));
    button(fixture, 'Next page').click();
    button(fixture, 'Previous page').click();
    (fixture.nativeElement.querySelectorAll('.pager .page')[3] as HTMLButtonElement).click();
    expect(emitted).toEqual([3, 1, 4]);
  });

  it('drops the pager when there is nothing to show', async () => {
    const fixture = await setup(1, 0);
    expect(fixture.nativeElement.textContent).toContain('No records');
    expect(fixture.nativeElement.querySelector('.pager')).toBeNull();
  });
});
